/**
 * Inventory Alert Service
 * Tracks inventory levels based on usage patterns and sends low stock alerts
 * Uses soft-tracking approach (estimated quantities based on usage, not hard counts)
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { sendNotification } from './unifiedNotificationService';

const alertLogger = logger.withContext('InventoryAlertService');

export interface InventoryLevel {
  partId: string;
  partName: string;
  partNumber?: string;
  category: string;
  estimatedQuantity: number;
  averageUsage: number; // Per month
  daysUntilStockout: number;
  alertLevel: 'low' | 'critical' | 'none';
  lastUsed?: Date;
  isTruckStock: boolean;
}

export interface LowStockAlert {
  partId: string;
  partName: string;
  partNumber?: string;
  category: string;
  estimatedQuantity: number;
  averageUsage: number;
  daysUntilStockout: number;
  alertLevel: 'low' | 'critical';
  recommendedReorderQuantity: number;
}

/**
 * Calculate estimated inventory based on usage patterns
 */
export async function calculateInventoryLevels(
  daysToAnalyze: number = 90
): Promise<InventoryLevel[]> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysToAnalyze);

  // Get all parts that are truck stock or common
  const parts = await prisma.part.findMany({
    where: {
      OR: [
        { isTruckStock: true },
        { isCommon: true },
      ],
    },
    include: {
      jobMaterials: {
        where: {
          createdAt: { gte: cutoffDate },
          source: 'TRUCK_STOCK',
        },
        select: {
          quantity: true,
          createdAt: true,
        },
      },
    },
  });

  const levels: InventoryLevel[] = [];

  for (const part of parts) {
    const usage = part.jobMaterials;
    const totalUsage = usage.reduce((sum: any, m: any) => sum + Number(m.quantity), 0);
    const averageUsagePerMonth = (totalUsage / daysToAnalyze) * 30;

    // Estimate current inventory based on last purchase order or initial stock
    // For now, we'll use a simple heuristic: if no recent usage, assume stock is available
    // In a real system, this would track actual inventory from purchase orders
    const lastUsed = usage.length > 0
      ? usage[usage.length - 1].createdAt
      : undefined;

    // Simple estimation: assume we start with a base stock and subtract usage
    // This is a placeholder - in production, you'd track actual inventory
    const baseStock = 100; // Placeholder - should come from purchase orders
    const estimatedQuantity = Math.max(0, baseStock - totalUsage);

    // Calculate days until stockout
    const daysUntilStockout = averageUsagePerMonth > 0
      ? (estimatedQuantity / (averageUsagePerMonth / 30))
      : 999;

    // Determine alert level
    let alertLevel: 'low' | 'critical' | 'none' = 'none';
    if (daysUntilStockout < 7) {
      alertLevel = 'critical';
    } else if (daysUntilStockout < 30) {
      alertLevel = 'low';
    }

    levels.push({
      partId: part.id,
      partName: part.name,
      partNumber: part.partNumber || undefined,
      category: part.category,
      estimatedQuantity,
      averageUsage: averageUsagePerMonth,
      daysUntilStockout: Math.floor(daysUntilStockout),
      alertLevel,
      lastUsed: lastUsed || undefined,
      isTruckStock: part.isTruckStock,
    });
  }

  return levels;
}

/**
 * Get low stock alerts
 */
export async function getLowStockAlerts(
  thresholdDays: number = 30
): Promise<LowStockAlert[]> {
  const levels = await calculateInventoryLevels();
  
  const alerts: LowStockAlert[] = [];

  for (const level of levels) {
    if (level.alertLevel !== 'none' && level.daysUntilStockout <= thresholdDays) {
      // Calculate recommended reorder quantity (30 days of usage + safety stock)
      const recommendedReorderQuantity = Math.ceil(
        (level.averageUsage / 30) * (thresholdDays + 7) // 30 days + 7 days safety stock
      );

      alerts.push({
        partId: level.partId,
        partName: level.partName,
        partNumber: level.partNumber,
        category: level.category,
        estimatedQuantity: level.estimatedQuantity,
        averageUsage: level.averageUsage,
        daysUntilStockout: level.daysUntilStockout,
        alertLevel: level.alertLevel,
        recommendedReorderQuantity,
      });
    }
  }

  return alerts.sort((a, b) => a.daysUntilStockout - b.daysUntilStockout);
}

/**
 * Send low stock alerts to admins
 */
export async function sendLowStockAlerts(): Promise<void> {
  alertLogger.debug('Checking for low stock alerts');

  try {
    const alerts = await getLowStockAlerts(30);

    if (alerts.length === 0) {
      alertLogger.debug('No low stock alerts');
      return;
    }

    // Get all admin users
    const admins = await prisma.user.findMany({
      where: { role: 'admin' },
      select: { id: true, email: true, phone: true },
    });

    if (admins.length === 0) {
      alertLogger.warn('No admin users found to send alerts');
      return;
    }

    // Group alerts by severity
    const criticalAlerts = alerts.filter(a => a.alertLevel === 'critical');
    const lowAlerts = alerts.filter(a => a.alertLevel === 'low');

    // Send notifications to all admins
    for (const admin of admins) {
      // Critical alerts
      if (criticalAlerts.length > 0) {
        const criticalMessage = `🚨 CRITICAL: ${criticalAlerts.length} part(s) running low on stock:\n\n` +
          criticalAlerts.slice(0, 5).map(a => 
            `• ${a.partName}${a.partNumber ? ` (${a.partNumber})` : ''} - ${a.daysUntilStockout} days remaining`
          ).join('\n') +
          (criticalAlerts.length > 5 ? `\n...and ${criticalAlerts.length - 5} more` : '');

        await sendNotification({
          type: 'system',
          title: 'Critical Low Stock Alert',
          message: criticalMessage,
          recipientId: admin.id,
          recipientEmail: admin.email || undefined,
          recipientPhone: admin.phone || undefined,
          priority: 'high',
          data: {
            alertType: 'low_stock',
            severity: 'critical',
            alerts: criticalAlerts,
          },
        });
      }

      // Low stock alerts (if not already sent critical)
      if (lowAlerts.length > 0 && criticalAlerts.length === 0) {
        const lowMessage = `⚠️ Low Stock Alert: ${lowAlerts.length} part(s) need reordering:\n\n` +
          lowAlerts.slice(0, 5).map(a => 
            `• ${a.partName}${a.partNumber ? ` (${a.partNumber})` : ''} - ${a.daysUntilStockout} days remaining`
          ).join('\n') +
          (lowAlerts.length > 5 ? `\n...and ${lowAlerts.length - 5} more` : '');

        await sendNotification({
          type: 'system',
          title: 'Low Stock Alert',
          message: lowMessage,
          recipientId: admin.id,
          recipientEmail: admin.email || undefined,
          recipientPhone: admin.phone || undefined,
          priority: 'normal',
          data: {
            alertType: 'low_stock',
            severity: 'low',
            alerts: lowAlerts,
          },
        });
      }
    }

    alertLogger.info('Low stock alerts sent', {
      critical: criticalAlerts.length,
      low: lowAlerts.length,
      recipients: admins.length,
    });
  } catch (error) {
    alertLogger.error('Error sending low stock alerts', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Get inventory level for a specific part
 */
export async function getPartInventoryLevel(partId: string): Promise<InventoryLevel | null> {
  const levels = await calculateInventoryLevels();
  return levels.find(l => l.partId === partId) || null;
}

