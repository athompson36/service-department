/**
 * Data Cleanup Script
 * Removes old, invalid, or orphaned data from the database
 */

import prisma from '../backend/src/lib/prisma';
import { logger } from '../backend/src/utils/logger';

const log = logger.withContext('DataCleanup');

export interface CleanupConfig {
  dryRun?: boolean;
  olderThanDays?: number;
  removeOrphaned?: boolean;
  removeDuplicates?: boolean;
  removeInvalid?: boolean;
}

export interface CleanupResult {
  success: boolean;
  recordsRemoved: number;
  recordsSkipped: number;
  errors: Array<{ type: string; error: string }>;
  summary: {
    oldRecords: number;
    orphanedRecords: number;
    duplicateRecords: number;
    invalidRecords: number;
  };
}

/**
 * Clean up data based on configuration
 */
export async function cleanupData(config: CleanupConfig = {}): Promise<CleanupResult> {
  const {
    dryRun = false,
    olderThanDays = 365,
    removeOrphaned = true,
    removeDuplicates = true,
    removeInvalid = true,
  } = config;

  log.info('Starting data cleanup', { dryRun, olderThanDays });

  let recordsRemoved = 0;
  let recordsSkipped = 0;
  const errors: Array<{ type: string; error: string }> = [];
  const summary = {
    oldRecords: 0,
    orphanedRecords: 0,
    duplicateRecords: 0,
    invalidRecords: 0,
  };

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

  try {
    // 1. Remove old records
    if (olderThanDays > 0) {
      log.info('Cleaning up old records', { cutoffDate });
      const oldRecords = await cleanupOldRecords(cutoffDate, dryRun);
      summary.oldRecords = oldRecords;
      recordsRemoved += oldRecords;
    }

    // 2. Remove orphaned records
    if (removeOrphaned) {
      log.info('Cleaning up orphaned records');
      const orphanedRecords = await cleanupOrphanedRecords(dryRun);
      summary.orphanedRecords = orphanedRecords;
      recordsRemoved += orphanedRecords;
    }

    // 3. Remove duplicate records
    if (removeDuplicates) {
      log.info('Cleaning up duplicate records');
      const duplicateRecords = await cleanupDuplicateRecords(dryRun);
      summary.duplicateRecords = duplicateRecords;
      recordsRemoved += duplicateRecords;
    }

    // 4. Remove invalid records
    if (removeInvalid) {
      log.info('Cleaning up invalid records');
      const invalidRecords = await cleanupInvalidRecords(dryRun);
      summary.invalidRecords = invalidRecords;
      recordsRemoved += invalidRecords;
    }

    log.info('Data cleanup complete', {
      removed: recordsRemoved,
      skipped: recordsSkipped,
      errors: errors.length,
    });

    return {
      success: errors.length === 0,
      recordsRemoved,
      recordsSkipped,
      errors,
      summary,
    };
  } catch (error: any) {
    log.error('Data cleanup failed', { error: error.message });
    throw error;
  }
}

/**
 * Clean up old records
 */
async function cleanupOldRecords(cutoffDate: Date, dryRun: boolean): Promise<number> {
  let count = 0;

  try {
    // Clean up old receipts
    const oldReceipts = await prisma.receipt.findMany({
      where: {
        createdAt: {
          lt: cutoffDate,
        },
        status: 'processed',
      },
    });

    if (!dryRun) {
      await prisma.receipt.deleteMany({
        where: {
          id: { in: oldReceipts.map(r => r.id) },
        },
      });
    }

    count += oldReceipts.length;
    log.debug(`Found ${oldReceipts.length} old receipts`);

    // Clean up old emails
    const oldEmails = await prisma.email.findMany({
      where: {
        createdAt: {
          lt: cutoffDate,
        },
        status: { in: ['sent', 'failed'] },
      },
    });

    if (!dryRun) {
      await prisma.email.deleteMany({
        where: {
          id: { in: oldEmails.map(e => e.id) },
        },
      });
    }

    count += oldEmails.length;
    log.debug(`Found ${oldEmails.length} old emails`);

    return count;
  } catch (error: any) {
    log.error('Failed to cleanup old records', { error: error.message });
    return count;
  }
}

/**
 * Clean up orphaned records
 */
async function cleanupOrphanedRecords(dryRun: boolean): Promise<number> {
  let count = 0;

  try {
    // Jobs without customers
    const orphanedJobs = await prisma.job.findMany({
      where: {
        customerId: null,
      },
    });

    if (!dryRun && orphanedJobs.length > 0) {
      await prisma.job.deleteMany({
        where: {
          id: { in: orphanedJobs.map(j => j.id) },
        },
      });
    }

    count += orphanedJobs.length;
    log.debug(`Found ${orphanedJobs.length} orphaned jobs`);

    // Quotes without jobs
    const orphanedQuotes = await prisma.quote.findMany({
      where: {
        jobId: null,
      },
    });

    if (!dryRun && orphanedQuotes.length > 0) {
      await prisma.quote.deleteMany({
        where: {
          id: { in: orphanedQuotes.map(q => q.id) },
        },
      });
    }

    count += orphanedQuotes.length;
    log.debug(`Found ${orphanedQuotes.length} orphaned quotes`);

    // Invoices without jobs
    const orphanedInvoices = await prisma.invoice.findMany({
      where: {
        jobId: null,
      },
    });

    if (!dryRun && orphanedInvoices.length > 0) {
      await prisma.invoice.deleteMany({
        where: {
          id: { in: orphanedInvoices.map(i => i.id) },
        },
      });
    }

    count += orphanedInvoices.length;
    log.debug(`Found ${orphanedInvoices.length} orphaned invoices`);

    // Purchase orders without suppliers
    const orphanedPOs = await prisma.purchaseOrder.findMany({
      where: {
        supplierId: null,
      },
    });

    if (!dryRun && orphanedPOs.length > 0) {
      await prisma.purchaseOrder.deleteMany({
        where: {
          id: { in: orphanedPOs.map(po => po.id) },
        },
      });
    }

    count += orphanedPOs.length;
    log.debug(`Found ${orphanedPOs.length} orphaned purchase orders`);

    return count;
  } catch (error: any) {
    log.error('Failed to cleanup orphaned records', { error: error.message });
    return count;
  }
}

/**
 * Clean up duplicate records
 */
async function cleanupDuplicateRecords(dryRun: boolean): Promise<number> {
  let count = 0;

  try {
    // Find duplicate job numbers
    const duplicateJobs = await prisma.$queryRaw<Array<{ jobNumber: string; count: bigint }>>`
      SELECT "jobNumber", COUNT(*) as count
      FROM jobs
      GROUP BY "jobNumber"
      HAVING COUNT(*) > 1
    `;

    for (const dup of duplicateJobs) {
      const jobs = await prisma.job.findMany({
        where: { jobNumber: dup.jobNumber },
        orderBy: { createdAt: 'desc' },
      });

      // Keep the most recent, delete others
      const toDelete = jobs.slice(1);

      if (!dryRun && toDelete.length > 0) {
        await prisma.job.deleteMany({
          where: {
            id: { in: toDelete.map(j => j.id) },
          },
        });
      }

      count += toDelete.length;
    }

    log.debug(`Found ${duplicateJobs.length} duplicate job numbers`);

    // Find duplicate quote numbers
    const duplicateQuotes = await prisma.$queryRaw<Array<{ quoteNumber: string; count: bigint }>>`
      SELECT "quoteNumber", COUNT(*) as count
      FROM quotes
      GROUP BY "quoteNumber"
      HAVING COUNT(*) > 1
    `;

    for (const dup of duplicateQuotes) {
      const quotes = await prisma.quote.findMany({
        where: { quoteNumber: dup.quoteNumber },
        orderBy: { createdAt: 'desc' },
      });

      const toDelete = quotes.slice(1);

      if (!dryRun && toDelete.length > 0) {
        await prisma.quote.deleteMany({
          where: {
            id: { in: toDelete.map(q => q.id) },
          },
        });
      }

      count += toDelete.length;
    }

    log.debug(`Found ${duplicateQuotes.length} duplicate quote numbers`);

    return count;
  } catch (error: any) {
    log.error('Failed to cleanup duplicate records', { error: error.message });
    return count;
  }
}

/**
 * Clean up invalid records
 */
async function cleanupInvalidRecords(dryRun: boolean): Promise<number> {
  let count = 0;

  try {
    // Customers without names
    const invalidCustomers = await prisma.customer.findMany({
      where: {
        OR: [
          { name: null },
          { name: '' },
        ],
      },
    });

    if (!dryRun && invalidCustomers.length > 0) {
      await prisma.customer.deleteMany({
        where: {
          id: { in: invalidCustomers.map(c => c.id) },
        },
      });
    }

    count += invalidCustomers.length;
    log.debug(`Found ${invalidCustomers.length} invalid customers`);

    // Jobs with invalid status
    const invalidJobs = await prisma.job.findMany({
      where: {
        status: {
          notIn: ['pending', 'in_progress', 'completed', 'cancelled', 'on_hold'],
        },
      },
    });

    if (!dryRun && invalidJobs.length > 0) {
      // Update to valid status instead of deleting
      await prisma.job.updateMany({
        where: {
          id: { in: invalidJobs.map(j => j.id) },
        },
        data: {
          status: 'pending',
        },
      });
    }

    log.debug(`Found ${invalidJobs.length} jobs with invalid status`);

    // Invoices with negative amounts
    const invalidInvoices = await prisma.invoice.findMany({
      where: {
        totalAmount: {
          lt: 0,
        },
      },
    });

    if (!dryRun && invalidInvoices.length > 0) {
      await prisma.invoice.deleteMany({
        where: {
          id: { in: invalidInvoices.map(i => i.id) },
        },
      });
    }

    count += invalidInvoices.length;
    log.debug(`Found ${invalidInvoices.length} invalid invoices`);

    return count;
  } catch (error: any) {
    log.error('Failed to cleanup invalid records', { error: error.message });
    return count;
  }
}

