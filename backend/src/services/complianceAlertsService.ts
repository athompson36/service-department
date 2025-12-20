/**
 * Compliance Alerts Service
 * Enhanced compliance alerting and notification system
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { sendNotification } from './unifiedNotificationService';

const alertsLogger = logger.withContext('ComplianceAlertsService');

export interface ComplianceAlert {
  complianceItemId: string;
  type: string;
  entityName: string;
  identifier: string;
  expiresOn: Date;
  daysUntilExpiration: number;
  alertLevel: 'expired' | 'critical' | 'warning' | 'info';
  message: string;
}

/**
 * Get compliance alerts
 */
export async function getComplianceAlerts(
  warningDays: number = 60,
  criticalDays: number = 30
): Promise<ComplianceAlert[]> {
  alertsLogger.debug('Getting compliance alerts', { warningDays, criticalDays });

  const now = new Date();
  const warningDate = new Date(now.getTime() + warningDays * 24 * 60 * 60 * 1000);
  const criticalDate = new Date(now.getTime() + criticalDays * 24 * 60 * 60 * 1000);

  // Get all compliance items
  const items = await prisma.complianceItem.findMany({
    orderBy: {
      expiresOn: 'asc',
    },
  });

  const alerts: ComplianceAlert[] = [];

  for (const item of items) {
    const expiresOn = new Date(item.expiresOn);
    const daysUntilExpiration = Math.ceil(
      (expiresOn.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    let alertLevel: 'expired' | 'critical' | 'warning' | 'info' = 'info';
    let message = '';

    if (daysUntilExpiration < 0) {
      alertLevel = 'expired';
      message = `${item.type} for ${item.entityName} (${item.identifier}) expired ${Math.abs(daysUntilExpiration)} days ago`;
    } else if (daysUntilExpiration <= criticalDays) {
      alertLevel = 'critical';
      message = `${item.type} for ${item.entityName} (${item.identifier}) expires in ${daysUntilExpiration} days`;
    } else if (daysUntilExpiration <= warningDays) {
      alertLevel = 'warning';
      message = `${item.type} for ${item.entityName} (${item.identifier}) expires in ${daysUntilExpiration} days`;
    } else {
      continue; // Skip items that are not expiring soon
    }

    alerts.push({
      complianceItemId: item.id,
      type: item.type,
      entityName: item.entityName,
      identifier: item.identifier,
      expiresOn,
      daysUntilExpiration,
      alertLevel,
      message,
    });
  }

  return alerts;
}

/**
 * Send compliance alerts to admins
 */
export async function sendComplianceAlerts(): Promise<void> {
  alertsLogger.debug('Sending compliance alerts');

  try {
    const alerts = await getComplianceAlerts(60, 30);

    if (alerts.length === 0) {
      alertsLogger.debug('No compliance alerts to send');
      return;
    }

    // Group alerts by severity
    const expiredAlerts = alerts.filter(a => a.alertLevel === 'expired');
    const criticalAlerts = alerts.filter(a => a.alertLevel === 'critical');
    const warningAlerts = alerts.filter(a => a.alertLevel === 'warning');

    // Get all admin users
    const admins = await prisma.user.findMany({
      where: { role: 'admin' },
      select: { id: true, email: true, phone: true },
    });

    if (admins.length === 0) {
      alertsLogger.warn('No admin users found to send alerts');
      return;
    }

    // Send alerts to admins
    for (const admin of admins) {
      // Expired alerts
      if (expiredAlerts.length > 0) {
        const expiredMessage = `🚨 EXPIRED: ${expiredAlerts.length} compliance item(s) have expired:\n\n` +
          expiredAlerts.slice(0, 5).map(a => 
            `• ${a.type} - ${a.entityName} (${a.identifier}) - Expired ${Math.abs(a.daysUntilExpiration)} days ago`
          ).join('\n') +
          (expiredAlerts.length > 5 ? `\n...and ${expiredAlerts.length - 5} more` : '');

        await sendNotification({
          type: 'compliance',
          title: 'Compliance Alert - EXPIRED',
          message: expiredMessage,
          recipientId: admin.id,
          recipientEmail: admin.email || undefined,
          recipientPhone: admin.phone || undefined,
          priority: 'high',
          data: {
            alertType: 'compliance',
            severity: 'expired',
            alerts: expiredAlerts,
          },
        });
      }

      // Critical alerts
      if (criticalAlerts.length > 0) {
        const criticalMessage = `⚠️ CRITICAL: ${criticalAlerts.length} compliance item(s) expiring within 30 days:\n\n` +
          criticalAlerts.slice(0, 5).map(a => 
            `• ${a.type} - ${a.entityName} (${a.identifier}) - Expires in ${a.daysUntilExpiration} days`
          ).join('\n') +
          (criticalAlerts.length > 5 ? `\n...and ${criticalAlerts.length - 5} more` : '');

        await sendNotification({
          type: 'compliance',
          title: 'Compliance Alert - Critical',
          message: criticalMessage,
          recipientId: admin.id,
          recipientEmail: admin.email || undefined,
          recipientPhone: admin.phone || undefined,
          priority: 'high',
          data: {
            alertType: 'compliance',
            severity: 'critical',
            alerts: criticalAlerts,
          },
        });
      }

      // Warning alerts (if no expired or critical)
      if (warningAlerts.length > 0 && expiredAlerts.length === 0 && criticalAlerts.length === 0) {
        const warningMessage = `📋 WARNING: ${warningAlerts.length} compliance item(s) expiring within 60 days:\n\n` +
          warningAlerts.slice(0, 5).map(a => 
            `• ${a.type} - ${a.entityName} (${a.identifier}) - Expires in ${a.daysUntilExpiration} days`
          ).join('\n') +
          (warningAlerts.length > 5 ? `\n...and ${warningAlerts.length - 5} more` : '');

        await sendNotification({
          type: 'compliance',
          title: 'Compliance Alert - Warning',
          message: warningMessage,
          recipientId: admin.id,
          recipientEmail: admin.email || undefined,
          recipientPhone: admin.phone || undefined,
          priority: 'normal',
          data: {
            alertType: 'compliance',
            severity: 'warning',
            alerts: warningAlerts,
          },
        });
      }
    }

    alertsLogger.info('Compliance alerts sent', {
      expired: expiredAlerts.length,
      critical: criticalAlerts.length,
      warning: warningAlerts.length,
      recipients: admins.length,
    });
  } catch (error) {
    alertsLogger.error('Error sending compliance alerts', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

