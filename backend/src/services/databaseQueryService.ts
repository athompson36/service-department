/**
 * Database Query Service
 * Provides safe database query capabilities for the Master AI agent
 */

import prisma from '../lib/prisma';

export interface DatabaseQueryResult {
  success: boolean;
  data?: any;
  error?: string;
  count?: number;
}

export class DatabaseQueryService {
  /**
   * Query parts/materials from the database
   */
  async queryParts(filters?: {
    search?: string;
    category?: string;
    isCommon?: boolean;
    isTruckStock?: boolean;
    limit?: number;
  }): Promise<DatabaseQueryResult> {
    try {
      const where: any = {};

      if (filters?.search) {
        where.OR = [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { partNumber: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ];
      }

      if (filters?.category) {
        where.category = filters.category;
      }

      if (filters?.isCommon !== undefined) {
        where.isCommon = filters.isCommon;
      }

      if (filters?.isTruckStock !== undefined) {
        where.isTruckStock = filters.isTruckStock;
      }

      const parts = await prisma.part.findMany({
        where,
        take: filters?.limit || 100,
        orderBy: [
          { isCommon: 'desc' },
          { name: 'asc' },
        ],
        select: {
          id: true,
          name: true,
          partNumber: true,
          category: true,
          description: true,
          defaultUnit: true,
          isCommon: true,
          isTruckStock: true,
        },
      });

      const count = await prisma.part.count({ where });

      return {
        success: true,
        data: parts,
        count,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to query parts',
      };
    }
  }

  /**
   * Get count of parts
   */
  async getPartsCount(): Promise<DatabaseQueryResult> {
    try {
      const count = await prisma.part.count();
      return {
        success: true,
        count,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to count parts',
      };
    }
  }

  /**
   * Query jobs from the database
   */
  async queryJobs(filters?: {
    search?: string;
    status?: string;
    customerId?: string;
    limit?: number;
  }): Promise<DatabaseQueryResult> {
    try {
      const where: any = {};

      if (filters?.search) {
        where.OR = [
          { jobNumber: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
          { address: { contains: filters.search, mode: 'insensitive' } },
        ];
      }

      if (filters?.status) {
        where.status = filters.status;
      }

      if (filters?.customerId) {
        where.customerId = filters.customerId;
      }

      const jobs = await prisma.job.findMany({
        where,
        take: filters?.limit || 50,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          jobNumber: true,
          description: true,
          status: true,
          address: true,
          customerId: true,
          createdAt: true,
        },
      });

      const count = await prisma.job.count({ where });

      return {
        success: true,
        data: jobs,
        count,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to query jobs',
      };
    }
  }

  /**
   * Query customers from the database
   */
  async queryCustomers(filters?: {
    search?: string;
    limit?: number;
  }): Promise<DatabaseQueryResult> {
    try {
      const where: any = {};

      if (filters?.search) {
        where.OR = [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { email: { contains: filters.search, mode: 'insensitive' } },
          { phone: { contains: filters.search, mode: 'insensitive' } },
        ];
      }

      const customers = await prisma.customer.findMany({
        where,
        take: filters?.limit || 50,
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          address: true,
        },
      });

      const count = await prisma.customer.count({ where });

      return {
        success: true,
        data: customers,
        count,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to query customers',
      };
    }
  }

  /**
   * Query employees from the database
   */
  async queryEmployees(filters?: {
    search?: string;
    isActive?: boolean;
    limit?: number;
  }): Promise<DatabaseQueryResult> {
    try {
      const where: any = {};

      if (filters?.search) {
        where.OR = [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { email: { contains: filters.search, mode: 'insensitive' } },
        ];
      }

      if (filters?.isActive !== undefined) {
        where.isActive = filters.isActive;
      }

      const employees = await prisma.user.findMany({
        where,
        take: filters?.limit || 50,
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
        },
      });

      const count = await prisma.user.count({ where });

      return {
        success: true,
        data: employees,
        count,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to query employees',
      };
    }
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats(): Promise<DatabaseQueryResult> {
    try {
      if (!prisma) {
        return {
          success: false,
          error: 'Prisma client not initialized',
        };
      }

      if (!prisma.part || !prisma.job || !prisma.customer || !prisma.user) {
        return {
          success: false,
          error: `Prisma models not available. Available: ${Object.keys(prisma).filter(k => !k.startsWith('$') && !k.startsWith('_')).join(', ')}`,
        };
      }

      const [partsCount, jobsCount, customersCount, employeesCount] = await Promise.all([
        prisma.part.count().catch((e: any) => {
          console.error('Error counting parts:', e);
          return 0;
        }),
        prisma.job.count().catch((e: any) => {
          console.error('Error counting jobs:', e);
          return 0;
        }),
        prisma.customer.count().catch((e: any) => {
          console.error('Error counting customers:', e);
          return 0;
        }),
        prisma.user.count().catch((e: any) => {
          console.error('Error counting employees:', e);
          return 0;
        }),
      ]);

      return {
        success: true,
        data: {
          parts: partsCount,
          jobs: jobsCount,
          customers: customersCount,
          employees: employeesCount,
        },
      };
    } catch (error: any) {
      console.error('Error in getDatabaseStats:', error);
      return {
        success: false,
        error: error.message || 'Failed to get database stats',
      };
    }
  }
}

export const databaseQueryService = new DatabaseQueryService();

