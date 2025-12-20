/**
 * License Expiration Alert Service
 * Tracks employee license expirations and sends alerts
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { sendNotification } from './unifiedNotificationService';

const alertLogger = logger.withContext('LicenseAlertService');

export interface LicenseExpirationAlert {
  licenseId: string;
  employeeId: string;
  employeeName: string;
  licenseType: string;
  licenseNumber: string;
  expirationDate: Date;
  daysUntilExpiration: number;
  alertLevel: 'expired' | 'critical' | 'warning' | 'none';
}

/**
 * Get license expiration alerts
 */
export async function getLicenseExpirationAlerts(
  warningDays: number = 60,
  criticalDays: number = 30
): Promise<LicenseExpirationAlert[]> {
  const now = new Date();
  const warningDate = new Date();
  warningDate.setDate(warningDate.getDate() + warningDays);
  const criticalDate = new Date();
  criticalDate.setDate(criticalDate.getDate() + criticalDays);

  // Get all licenses expiring within warning period
  const licenses = await prisma.employeeLicense.findMany({
    where: {
      expirationDate: {
        lte: warningDate,
      },
    },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
        },
      },
    },
    orderBy: {
      expirationDate: 'asc',
    },
  });

  const alerts: LicenseExpirationAlert[] = [];

  for (const license of licenses) {
    const daysUntilExpiration = Math.floor(
      (license.expirationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    let alertLevel: 'expired' | 'critical' | 'warning' | 'none' = 'none';
    
    if (daysUntilExpiration < 0) {
      alertLevel = 'expired';
    } else if (daysUntilExpiration <= criticalDays) {
      alertLevel = 'critical';
    } else if (daysUntilExpiration <= warningDays) {
      alertLevel = 'warning';
    }

    if (alertLevel !== 'none') {
      alerts.push({
        licenseId: license.id,
        employeeId: license.employeeId,
        employeeName: `${license.employee.firstName} ${license.employee.lastName}`,
        licenseType: license.licenseType,
        licenseNumber: license.licenseNumber,
        expirationDate: license.expirationDate,
        daysUntilExpiration,
        alertLevel,
      });
    }
  }

  return alerts;
}

/**
 * Send license expiration alerts
 */
export async function sendLicenseExpirationAlerts(): Promise<void> {
  alertLogger.debug('Checking for license expiration alerts');

  try {
    const alerts = await getLicenseExpirationAlerts(60, 30);

    if (alerts.length === 0) {
      alertLogger.debug('No license expiration alerts');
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

    // Send alerts to admins
    if (admins.length > 0) {
      // Expired licenses
      if (expiredAlerts.length > 0) {
        const expiredMessage = `🚨 EXPIRED: ${expiredAlerts.length} license(s) have expired:\n\n` +
          expiredAlerts.map(a => 
            `• ${a.employeeName} - ${a.licenseType} (${a.licenseNumber}) - Expired ${Math.abs(a.daysUntilExpiration)} days ago`
          ).join('\n');

        for (const admin of admins) {
          await sendNotification({
            type: 'compliance',
            title: 'License Expiration Alert - EXPIRED',
            message: expiredMessage,
            recipientId: admin.id,
            recipientEmail: admin.email || undefined,
            recipientPhone: admin.phone || undefined,
            priority: 'high',
            data: {
              alertType: 'license_expiration',
              severity: 'expired',
              alerts: expiredAlerts,
            },
          });
        }
      }

      // Critical alerts (expiring within 30 days)
      if (criticalAlerts.length > 0) {
        const criticalMessage = `⚠️ CRITICAL: ${criticalAlerts.length} license(s) expiring within 30 days:\n\n` +
          criticalAlerts.map(a => 
            `• ${a.employeeName} - ${a.licenseType} (${a.licenseNumber}) - Expires in ${a.daysUntilExpiration} days`
          ).join('\n');

        for (const admin of admins) {
          await sendNotification({
            type: 'compliance',
            title: 'License Expiration Alert - Critical',
            message: criticalMessage,
            recipientId: admin.id,
            recipientEmail: admin.email || undefined,
            recipientPhone: admin.phone || undefined,
            priority: 'high',
            data: {
              alertType: 'license_expiration',
              severity: 'critical',
              alerts: criticalAlerts,
            },
          });
        }
      }

      // Warning alerts (expiring within 60 days)
      if (warningAlerts.length > 0 && expiredAlerts.length === 0 && criticalAlerts.length === 0) {
        const warningMessage = `📋 WARNING: ${warningAlerts.length} license(s) expiring within 60 days:\n\n` +
          warningAlerts.map(a => 
            `• ${a.employeeName} - ${a.licenseType} (${a.licenseNumber}) - Expires in ${a.daysUntilExpiration} days`
          ).join('\n');

        for (const admin of admins) {
          await sendNotification({
            type: 'compliance',
            title: 'License Expiration Alert - Warning',
            message: warningMessage,
            recipientId: admin.id,
            recipientEmail: admin.email || undefined,
            recipientPhone: admin.phone || undefined,
            priority: 'normal',
            data: {
              alertType: 'license_expiration',
              severity: 'warning',
              alerts: warningAlerts,
            },
          });
        }
      }
    }

    // Send alerts to employees about their own licenses
    const employeeAlerts = new Map<string, LicenseExpirationAlert[]>();
    for (const alert of alerts) {
      if (!employeeAlerts.has(alert.employeeId)) {
        employeeAlerts.set(alert.employeeId, []);
      }
      employeeAlerts.get(alert.employeeId)!.push(alert);
    }

    for (const [employeeId, employeeLicenseAlerts] of employeeAlerts.entries()) {
      const employee = await prisma.user.findUnique({
        where: { id: employeeId },
        select: { id: true, email: true, phone: true, firstName: true, lastName: true },
      });

      if (!employee) continue;

      const expired = employeeLicenseAlerts.filter(a => a.alertLevel === 'expired');
      const critical = employeeLicenseAlerts.filter(a => a.alertLevel === 'critical');
      const warning = employeeLicenseAlerts.filter(a => a.alertLevel === 'warning');

      if (expired.length > 0) {
        const message = `🚨 Your license(s) have expired:\n\n` +
          expired.map(a => 
            `• ${a.licenseType} (${a.licenseNumber}) - Expired ${Math.abs(a.daysUntilExpiration)} days ago`
          ).join('\n') +
          `\n\nPlease renew immediately to maintain compliance.`;

        await sendNotification({
          type: 'compliance',
          title: 'License Expired',
          message,
          recipientId: employee.id,
          recipientEmail: employee.email || undefined,
          recipientPhone: employee.phone || undefined,
          priority: 'high',
          data: {
            alertType: 'license_expiration',
            severity: 'expired',
            alerts: expired,
          },
        });
      } else if (critical.length > 0) {
        const message = `⚠️ Your license(s) are expiring soon:\n\n` +
          critical.map(a => 
            `• ${a.licenseType} (${a.licenseNumber}) - Expires in ${a.daysUntilExpiration} days`
          ).join('\n') +
          `\n\nPlease renew to avoid expiration.`;

        await sendNotification({
          type: 'compliance',
          title: 'License Expiring Soon',
          message,
          recipientId: employee.id,
          recipientEmail: employee.email || undefined,
          recipientPhone: employee.phone || undefined,
          priority: 'high',
          data: {
            alertType: 'license_expiration',
            severity: 'critical',
            alerts: critical,
          },
        });
      } else if (warning.length > 0) {
        const message = `📋 Your license(s) will expire soon:\n\n` +
          warning.map(a => 
            `• ${a.licenseType} (${a.licenseNumber}) - Expires in ${a.daysUntilExpiration} days`
          ).join('\n') +
          `\n\nPlease plan for renewal.`;

        await sendNotification({
          type: 'compliance',
          title: 'License Expiration Reminder',
          message,
          recipientId: employee.id,
          recipientEmail: employee.email || undefined,
          recipientPhone: employee.phone || undefined,
          priority: 'normal',
          data: {
            alertType: 'license_expiration',
            severity: 'warning',
            alerts: warning,
          },
        });
      }
    }

    alertLogger.info('License expiration alerts sent', {
      expired: expiredAlerts.length,
      critical: criticalAlerts.length,
      warning: warningAlerts.length,
      employeesNotified: employeeAlerts.size,
    });
  } catch (error) {
    alertLogger.error('Error sending license expiration alerts', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Get license expiration alert for a specific employee
 */
export async function getEmployeeLicenseAlerts(employeeId: string): Promise<LicenseExpirationAlert[]> {
  const allAlerts = await getLicenseExpirationAlerts(60, 30);
  return allAlerts.filter(a => a.employeeId === employeeId);
}

