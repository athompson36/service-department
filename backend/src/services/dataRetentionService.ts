/**
 * Data Retention Service
 * Enforces data retention policies for compliance and storage management
 */

import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

const log = logger.withContext('DataRetention');

const prisma = new PrismaClient();

/**
 * Retention policy configuration
 * Defines how long different types of data should be retained
 */
export interface RetentionPolicy {
  entity: string;
  retentionDays: number;
  condition?: (record: any) => boolean; // Optional condition for selective retention
  archiveBeforeDelete?: boolean; // Archive to backup before deleting
  description: string;
}

/**
 * Default retention policies
 * Based on common business and legal requirements
 */
export const DEFAULT_RETENTION_POLICIES: RetentionPolicy[] = [
  // Financial records - retain for 7 years (tax/legal requirement)
  {
    entity: 'Invoice',
    retentionDays: 2555, // 7 years
    description: 'Invoices must be retained for 7 years for tax compliance',
  },
  {
    entity: 'Payment',
    retentionDays: 2555, // 7 years
    description: 'Payment records must be retained for 7 years for tax compliance',
  },
  {
    entity: 'BankTransaction',
    retentionDays: 2555, // 7 years
    description: 'Bank transactions must be retained for 7 years for tax compliance',
  },
  {
    entity: 'SupplierInvoice',
    retentionDays: 2555, // 7 years
    description: 'Supplier invoices must be retained for 7 years for tax compliance',
  },
  {
    entity: 'Receipt',
    retentionDays: 2555, // 7 years
    description: 'Receipts must be retained for 7 years for tax compliance',
  },
  
  // Job records - retain for 5 years (business operations)
  {
    entity: 'Job',
    retentionDays: 1825, // 5 years
    condition: (job) => job.status === 'cancelled' || job.status === 'complete',
    description: 'Completed/cancelled jobs retained for 5 years',
  },
  {
    entity: 'Quote',
    retentionDays: 1825, // 5 years
    condition: (quote) => quote.status === 'rejected' || quote.status === 'expired',
    description: 'Rejected/expired quotes retained for 5 years',
  },
  {
    entity: 'TimeCard',
    retentionDays: 1825, // 5 years
    description: 'Time cards retained for 5 years for payroll compliance',
  },
  
  // Communication records - retain for 3 years
  {
    entity: 'Email',
    retentionDays: 1095, // 3 years
    description: 'Email records retained for 3 years',
  },
  {
    entity: 'Notification',
    retentionDays: 1095, // 3 years
    description: 'Notifications retained for 3 years',
  },
  
  // Logs and audit trails - retain for 1 year
  {
    entity: 'AuditLog',
    retentionDays: 365, // 1 year
    description: 'Audit logs retained for 1 year',
  },
  
  // Temporary/transient data - retain for 90 days
  {
    entity: 'File',
    retentionDays: 90,
    condition: (file) => {
      // Delete files that are not associated with active records
      return !file.jobId && !file.invoiceId && !file.quoteId;
    },
    description: 'Unattached files retained for 90 days',
  },
  
  // User activity - retain for 2 years
  {
    entity: 'User',
    retentionDays: 730, // 2 years
    condition: (user) => {
      // Only apply to inactive users
      return !user.isActive && user.lastLoginAt && 
        new Date(user.lastLoginAt).getTime() < Date.now() - (730 * 24 * 60 * 60 * 1000);
    },
    description: 'Inactive user data retained for 2 years after last login',
  },
];

/**
 * Data retention service
 */
export class DataRetentionService {
  private policies: RetentionPolicy[];

  constructor(policies: RetentionPolicy[] = DEFAULT_RETENTION_POLICIES) {
    this.policies = policies;
  }

  /**
   * Get retention policy for an entity
   */
  getPolicy(entity: string): RetentionPolicy | undefined {
    return this.policies.find(p => p.entity === entity);
  }

  /**
   * Apply retention policy for a specific entity
   */
  async applyPolicy(entity: string, dryRun: boolean = false): Promise<{
    deleted: number;
    archived: number;
    errors: number;
  }> {
    const policy = this.getPolicy(entity);
    if (!policy) {
      log.warn(`No retention policy found for entity: ${entity}`);
      return { deleted: 0, archived: 0, errors: 0 };
    }

    log.info(`Applying retention policy for ${entity}`, {
      retentionDays: policy.retentionDays,
      dryRun,
    });

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - policy.retentionDays);

    let deleted = 0;
    let archived = 0;
    let errors = 0;

    try {
      // Get records older than retention period
      const records = await this.getRecordsToDelete(entity, cutoffDate, policy);

      if (records.length === 0) {
        log.info(`No records to delete for ${entity}`);
        return { deleted: 0, archived: 0, errors: 0 };
      }

      log.info(`Found ${records.length} records to process for ${entity}`);

      // Archive if configured
      if (policy.archiveBeforeDelete && !dryRun) {
        try {
          await this.archiveRecords(entity, records);
          archived = records.length;
          log.info(`Archived ${archived} records for ${entity}`);
        } catch (error) {
          log.error(`Failed to archive records for ${entity}`, error);
          errors += records.length;
        }
      }

      // Delete records
      if (!dryRun) {
        try {
          deleted = await this.deleteRecords(entity, records);
          log.info(`Deleted ${deleted} records for ${entity}`);
        } catch (error) {
          log.error(`Failed to delete records for ${entity}`, error);
          errors += records.length;
        }
      } else {
        deleted = records.length;
        log.info(`[DRY RUN] Would delete ${deleted} records for ${entity}`);
      }
    } catch (error) {
      log.error(`Error applying retention policy for ${entity}`, error);
      errors++;
    }

    return { deleted, archived, errors };
  }

  /**
   * Get records that should be deleted based on retention policy
   */
  private async getRecordsToDelete(
    entity: string,
    cutoffDate: Date,
    policy: RetentionPolicy
  ): Promise<any[]> {
    // Build query based on entity type
    const where: any = {
      createdAt: {
        lt: cutoffDate,
      },
    };

    // Apply condition if provided
    if (policy.condition) {
      // Note: This is a simplified approach. In production, you'd want to
      // build more sophisticated queries based on the condition
      const allRecords = await (prisma as any)[entity.toLowerCase()].findMany({
        where: {
          createdAt: {
            lt: cutoffDate,
          },
        },
      });

      return allRecords.filter(policy.condition);
    }

    // Execute query
    try {
      return await (prisma as any)[entity.toLowerCase()].findMany({ where });
    } catch (error) {
      log.error(`Error querying ${entity}`, error);
      return [];
    }
  }

  /**
   * Delete records
   */
  private async deleteRecords(entity: string, records: any[]): Promise<number> {
    if (records.length === 0) return 0;

    const ids = records.map(r => r.id);
    const modelName = entity.toLowerCase();

    try {
      // Use deleteMany for efficiency
      const result = await (prisma as any)[modelName].deleteMany({
        where: {
          id: {
            in: ids,
          },
        },
      });

      return result.count;
    } catch (error) {
      log.error(`Error deleting ${entity} records`, error);
      throw error;
    }
  }

  /**
   * Archive records before deletion
   */
  private async archiveRecords(entity: string, records: any[]): Promise<void> {
    // In a real implementation, you would:
    // 1. Export records to a backup file (JSON, CSV, etc.)
    // 2. Upload to secure backup storage (S3, etc.)
    // 3. Store archive metadata in database

    log.info(`Archiving ${records.length} ${entity} records`);
    
    // Placeholder for archive implementation
    // TODO: Implement actual archiving logic
  }

  /**
   * Apply all retention policies
   */
  async applyAllPolicies(dryRun: boolean = false): Promise<{
    [entity: string]: {
      deleted: number;
      archived: number;
      errors: number;
    };
  }> {
    const results: {
      [entity: string]: {
        deleted: number;
        archived: number;
        errors: number;
      };
    } = {};

    log.info('Applying all retention policies', { dryRun, policyCount: this.policies.length });

    for (const policy of this.policies) {
      try {
        results[policy.entity] = await this.applyPolicy(policy.entity, dryRun);
      } catch (error) {
        log.error(`Error applying policy for ${policy.entity}`, error);
        results[policy.entity] = { deleted: 0, archived: 0, errors: 1 };
      }
    }

    return results;
  }

  /**
   * Get retention policy summary
   */
  getPolicySummary(): {
    entity: string;
    retentionDays: number;
    retentionYears: number;
    description: string;
  }[] {
    return this.policies.map(policy => ({
      entity: policy.entity,
      retentionDays: policy.retentionDays,
      retentionYears: Math.round((policy.retentionDays / 365) * 10) / 10,
      description: policy.description,
    }));
  }
}

// Export singleton instance
export const dataRetentionService = new DataRetentionService();
export default dataRetentionService;

