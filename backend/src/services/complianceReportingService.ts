/**
 * Compliance Reporting Service
 * Generates compliance reports and analytics
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const reportingLogger = logger.withContext('ComplianceReportingService');

export interface ComplianceReport {
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    totalItems: number;
    expiringSoon: number; // Within 30 days
    expired: number;
    compliant: number;
    nonCompliant: number;
  };
  byType: Record<string, {
    total: number;
    expiringSoon: number;
    expired: number;
  }>;
  upcomingExpirations: Array<{
    id: string;
    type: string;
    entityName: string;
    identifier: string;
    expiresOn: Date;
    daysUntilExpiration: number;
  }>;
  expiredItems: Array<{
    id: string;
    type: string;
    entityName: string;
    identifier: string;
    expiresOn: Date;
    daysOverdue: number;
  }>;
}

/**
 * Generate compliance report
 */
export async function generateComplianceReport(
  startDate?: Date,
  endDate?: Date
): Promise<ComplianceReport> {
  reportingLogger.debug('Generating compliance report', { startDate, endDate });

  const now = new Date();
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  // Get all compliance items
  const allItems = await prisma.complianceItem.findMany({
    orderBy: {
      expiresOn: 'asc',
    },
  });

  // Filter by date range if provided
  let items = allItems;
  if (startDate || endDate) {
    items = allItems.filter((item: any) => {
      const expiresOn = new Date(item.expiresOn);
      if (startDate && expiresOn < startDate) return false;
      if (endDate && expiresOn > endDate) return false;
      return true;
    });
  }

  // Calculate summary
  const expired = items.filter((item: any) => new Date(item.expiresOn) < now);
  const expiringSoon = items.filter(
    (item: any) => {
      const expiresOn = new Date(item.expiresOn);
      return expiresOn >= now && expiresOn <= thirtyDaysFromNow;
    }
  );
  const compliant = items.filter((item: any) => new Date(item.expiresOn) > thirtyDaysFromNow);

  // Group by type
  const byType: Record<string, any> = {};
  for (const item of items) {
    if (!byType[item.type]) {
      byType[item.type] = {
        total: 0,
        expiringSoon: 0,
        expired: 0,
      };
    }

    byType[item.type].total++;
    const expiresOn = new Date(item.expiresOn);
    if (expiresOn < now) {
      byType[item.type].expired++;
    } else if (expiresOn <= thirtyDaysFromNow) {
      byType[item.type].expiringSoon++;
    }
  }

  // Get upcoming expirations
  const upcomingExpirations = items
    .filter((item: any) => {
      const expiresOn = new Date(item.expiresOn);
      return expiresOn >= now && expiresOn <= thirtyDaysFromNow;
    })
    .map((item: any) => {
      const expiresOn = new Date(item.expiresOn);
      const daysUntilExpiration = Math.ceil(
        (expiresOn.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );
      return {
        id: item.id,
        type: item.type,
        entityName: item.entityName,
        identifier: item.identifier,
        expiresOn,
        daysUntilExpiration,
      };
    })
    .sort((a: any, b: any) => a.daysUntilExpiration - b.daysUntilExpiration);

  // Get expired items
  const expiredItems = expired.map((item: any) => {
    const expiresOn = new Date(item.expiresOn);
    const daysOverdue = Math.ceil(
      (now.getTime() - expiresOn.getTime()) / (1000 * 60 * 60 * 24)
    );
    return {
      id: item.id,
      type: item.type,
      entityName: item.entityName,
      identifier: item.identifier,
      expiresOn,
      daysOverdue,
    };
  })
  .sort((a: any, b: any) => b.daysOverdue - a.daysOverdue);

  const report: ComplianceReport = {
    period: {
      start: startDate || new Date(0),
      end: endDate || new Date(),
    },
    summary: {
      totalItems: items.length,
      expiringSoon: expiringSoon.length,
      expired: expired.length,
      compliant: compliant.length,
      nonCompliant: expired.length,
    },
    byType,
    upcomingExpirations,
    expiredItems,
  };

  reportingLogger.info('Compliance report generated', {
    totalItems: items.length,
    expired: expired.length,
    expiringSoon: expiringSoon.length,
  });

  return report;
}

/**
 * Get compliance status by type
 */
export async function getComplianceStatusByType(): Promise<Record<string, {
  total: number;
  compliant: number;
  expiringSoon: number;
  expired: number;
  complianceRate: number; // percentage
}>> {
  const now = new Date();
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const items = await prisma.complianceItem.findMany();

  const statusByType: Record<string, any> = {};

  for (const item of items) {
    if (!statusByType[item.type]) {
      statusByType[item.type] = {
        total: 0,
        compliant: 0,
        expiringSoon: 0,
        expired: 0,
      };
    }

    statusByType[item.type].total++;
    const expiresOn = new Date(item.expiresOn);

    if (expiresOn < now) {
      statusByType[item.type].expired++;
    } else if (expiresOn <= thirtyDaysFromNow) {
      statusByType[item.type].expiringSoon++;
    } else {
      statusByType[item.type].compliant++;
    }
  }

  // Calculate compliance rates
  for (const type in statusByType) {
    const status = statusByType[type];
    status.complianceRate = status.total > 0
      ? ((status.compliant / status.total) * 100)
      : 100;
  }

  return statusByType;
}

