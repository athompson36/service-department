/**
 * Parts Usage Analytics Service
 * Provides comprehensive analytics on parts usage, trends, and patterns
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const analyticsLogger = logger.withContext('PartsAnalyticsService');

export interface PartUsageStats {
  partId: string;
  partName: string;
  partNumber?: string;
  category: string;
  totalUsage: number; // Total quantity used
  usageCount: number; // Number of jobs using this part
  averageQuantityPerJob: number;
  totalCost: number;
  averageCost: number;
  firstUsed?: Date;
  lastUsed?: Date;
  jobs: Array<{
    jobId: string;
    jobNumber?: string;
    quantity: number;
    unitCost: number;
    usedAt: Date;
  }>;
}

export interface PartsUsageTrend {
  period: string; // Date or period identifier
  totalPartsUsed: number;
  uniquePartsCount: number;
  totalCost: number;
  topParts: Array<{
    partId: string;
    partName: string;
    quantity: number;
    cost: number;
  }>;
}

export interface CategoryUsageStats {
  category: string;
  totalUsage: number;
  totalCost: number;
  partCount: number;
  averageCostPerPart: number;
  topParts: Array<{
    partId: string;
    partName: string;
    usage: number;
    cost: number;
  }>;
}

/**
 * Get usage statistics for a specific part
 */
export async function getPartUsageStats(
  partId: string,
  options?: {
    startDate?: Date;
    endDate?: Date;
  }
): Promise<PartUsageStats | null> {
  analyticsLogger.debug('Getting part usage stats', { partId, options });

  const part = await prisma.part.findUnique({
    where: { id: partId },
    select: {
      id: true,
      name: true,
      partNumber: true,
      category: true,
    },
  });

  if (!part) {
    return null;
  }

  const where: any = { partId };
  if (options?.startDate || options?.endDate) {
    where.job = {};
    if (options.startDate) {
      where.job.createdAt = { gte: options.startDate };
    }
    if (options.endDate) {
      where.job.createdAt = {
        ...where.job.createdAt,
        lte: options.endDate,
      };
    }
  }

  const jobMaterials = await prisma.jobMaterial.findMany({
    where,
    include: {
      job: {
        select: {
          id: true,
          jobNumber: true,
          createdAt: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  if (jobMaterials.length === 0) {
    return {
      partId: part.id,
      partName: part.name,
      partNumber: part.partNumber || undefined,
      category: part.category,
      totalUsage: 0,
      usageCount: 0,
      averageQuantityPerJob: 0,
      totalCost: 0,
      averageCost: 0,
      jobs: [],
    };
  }

  const totalUsage = jobMaterials.reduce((sum: any, jm: any) => sum + Number(jm.quantity), 0);
  const usageCount = new Set(jobMaterials.map((jm: any) => jm.jobId)).size;
  const averageQuantityPerJob = usageCount > 0 ? totalUsage / usageCount : 0;

  const totalCost = jobMaterials.reduce((sum: any, jm: any) => {
    const unitCost = jm.unitCost ? Number(jm.unitCost) : 0;
    const quantity = Number(jm.quantity);
    return sum + (unitCost * quantity);
  }, 0);

  const averageCost = jobMaterials.length > 0
    ? totalCost / jobMaterials.length
    : 0;

  const firstUsed = jobMaterials.length > 0
    ? jobMaterials[jobMaterials.length - 1].createdAt
    : undefined;

  const lastUsed = jobMaterials.length > 0
    ? jobMaterials[0].createdAt
    : undefined;

  const jobs = jobMaterials.map((jm: any) => ({
    jobId: jm.jobId,
    jobNumber: jm.job.jobNumber || undefined,
    quantity: Number(jm.quantity),
    unitCost: jm.unitCost ? Number(jm.unitCost) : 0,
    usedAt: jm.createdAt,
  }));

  return {
    partId: part.id,
    partName: part.name,
    partNumber: part.partNumber || undefined,
    category: part.category,
    totalUsage,
    usageCount,
    averageQuantityPerJob,
    totalCost,
    averageCost,
    firstUsed,
    lastUsed,
    jobs,
  };
}

/**
 * Get usage statistics for all parts
 */
export async function getAllPartsUsageStats(options?: {
  startDate?: Date;
  endDate?: Date;
  category?: string;
  limit?: number;
  sortBy?: 'usage' | 'cost' | 'frequency';
}): Promise<PartUsageStats[]> {
  analyticsLogger.debug('Getting all parts usage stats', { options });

  const parts = await prisma.part.findMany({
    where: options?.category ? { category: options.category } : undefined,
    select: {
      id: true,
    },
  });

  const stats: PartUsageStats[] = [];

  for (const part of parts) {
    const partStats = await getPartUsageStats(part.id, {
      startDate: options?.startDate,
      endDate: options?.endDate,
    });

    if (partStats && partStats.usageCount > 0) {
      stats.push(partStats);
    }
  }

  // Sort
  if (options?.sortBy) {
    stats.sort((a, b) => {
      if (options.sortBy === 'usage') {
        return b.totalUsage - a.totalUsage;
      } else if (options.sortBy === 'cost') {
        return b.totalCost - a.totalCost;
      } else {
        return b.usageCount - a.usageCount;
      }
    });
  }

  // Limit
  if (options?.limit) {
    return stats.slice(0, options.limit);
  }

  return stats;
}

/**
 * Get usage trends over time
 */
export async function getPartsUsageTrends(options?: {
  startDate?: Date;
  endDate?: Date;
  groupBy?: 'day' | 'week' | 'month';
  limit?: number;
}): Promise<PartsUsageTrend[]> {
  analyticsLogger.debug('Getting parts usage trends', { options });

  const startDate = options?.startDate || new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const endDate = options?.endDate || new Date();
  const groupBy = options?.groupBy || 'week';

  const jobMaterials = await prisma.jobMaterial.findMany({
    where: {
      job: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
    },
    include: {
      part: {
        select: {
          id: true,
          name: true,
        },
      },
      job: {
        select: {
          id: true,
          createdAt: true,
        },
      },
    },
  });

  // Group by period
  const trends = new Map<string, {
    parts: Map<string, { quantity: number; cost: number }>;
    totalCost: number;
  }>();

  for (const jm of jobMaterials) {
    // Determine period key
    let periodKey: string;
    const date = new Date(jm.job.createdAt);

    if (groupBy === 'day') {
      periodKey = date.toISOString().split('T')[0];
    } else if (groupBy === 'week') {
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - date.getDay());
      periodKey = weekStart.toISOString().split('T')[0];
    } else {
      periodKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    }

    if (!trends.has(periodKey)) {
      trends.set(periodKey, {
        parts: new Map(),
        totalCost: 0,
      });
    }

    const trend = trends.get(periodKey)!;
    const partId = jm.partId;
    const quantity = Number(jm.quantity);
    const unitCost = jm.unitCost ? Number(jm.unitCost) : 0;
    const cost = quantity * unitCost;

    if (!trend.parts.has(partId)) {
      trend.parts.set(partId, { quantity: 0, cost: 0 });
    }

    const partData = trend.parts.get(partId)!;
    partData.quantity += quantity;
    partData.cost += cost;
    trend.totalCost += cost;
  }

  // Convert to array format
  const result: PartsUsageTrend[] = [];

  for (const [period, trend] of trends.entries()) {
    // Get top parts for this period
    const topParts = Array.from(trend.parts.entries())
      .map(([partId, data]: [string, any]) => {
        const part = jobMaterials.find((jm: any) => jm.partId === partId)?.part;
        return {
          partId,
          partName: part?.name || 'Unknown',
          quantity: data.quantity,
          cost: data.cost,
        };
      })
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, options?.limit || 10);

    result.push({
      period,
      totalPartsUsed: Array.from(trend.parts.values()).reduce((sum, p) => sum + p.quantity, 0),
      uniquePartsCount: trend.parts.size,
      totalCost: trend.totalCost,
      topParts,
    });
  }

  return result.sort((a, b) => a.period.localeCompare(b.period));
}

/**
 * Get usage statistics by category
 */
export async function getCategoryUsageStats(options?: {
  startDate?: Date;
  endDate?: Date;
}): Promise<CategoryUsageStats[]> {
  analyticsLogger.debug('Getting category usage stats', { options });

  const where: any = {};
  if (options?.startDate || options?.endDate) {
    where.job = {};
    if (options.startDate) {
      where.job.createdAt = { gte: options.startDate };
    }
    if (options.endDate) {
      where.job.createdAt = {
        ...where.job.createdAt,
        lte: options.endDate,
      };
    }
  }

  const jobMaterials = await prisma.jobMaterial.findMany({
    where,
    include: {
      part: {
        select: {
          id: true,
          name: true,
          category: true,
        },
      },
    },
  });

  // Group by category
  const categoryMap = new Map<string, {
    parts: Map<string, { usage: number; cost: number }>;
    totalUsage: number;
    totalCost: number;
  }>();

  for (const jm of jobMaterials) {
    const category = jm.part.category || 'Uncategorized';
    const quantity = Number(jm.quantity);
    const unitCost = jm.unitCost ? Number(jm.unitCost) : 0;
    const cost = quantity * unitCost;

    if (!categoryMap.has(category)) {
      categoryMap.set(category, {
        parts: new Map(),
        totalUsage: 0,
        totalCost: 0,
      });
    }

    const categoryData = categoryMap.get(category)!;
    categoryData.totalUsage += quantity;
    categoryData.totalCost += cost;

    if (!categoryData.parts.has(jm.partId)) {
      categoryData.parts.set(jm.partId, { usage: 0, cost: 0 });
    }

    const partData = categoryData.parts.get(jm.partId)!;
    partData.usage += quantity;
    partData.cost += cost;
  }

  // Convert to array format
  const result: CategoryUsageStats[] = [];

  for (const [category, data] of categoryMap.entries()) {
    const topParts = Array.from(data.parts.entries())
      .map(([partId, partData]: [string, any]) => {
        const part = jobMaterials.find((jm: any) => jm.partId === partId)?.part;
        return {
          partId,
          partName: part?.name || 'Unknown',
          usage: partData.usage,
          cost: partData.cost,
        };
      })
      .sort((a, b) => b.usage - a.usage)
      .slice(0, 10);

    const partCount = data.parts.size;
    const averageCostPerPart = partCount > 0 ? data.totalCost / partCount : 0;

    result.push({
      category,
      totalUsage: data.totalUsage,
      totalCost: data.totalCost,
      partCount,
      averageCostPerPart,
      topParts,
    });
  }

  return result.sort((a, b) => b.totalCost - a.totalCost);
}

/**
 * Get most used parts
 */
export async function getMostUsedParts(options?: {
  limit?: number;
  startDate?: Date;
  endDate?: Date;
}): Promise<Array<{
  partId: string;
  partName: string;
  partNumber?: string;
  category: string;
  usageCount: number;
  totalQuantity: number;
  totalCost: number;
}>> {
  const stats = await getAllPartsUsageStats({
    startDate: options?.startDate,
    endDate: options?.endDate,
    sortBy: 'frequency',
    limit: options?.limit || 20,
  });

  return stats.map(s => ({
    partId: s.partId,
    partName: s.partName,
    partNumber: s.partNumber,
    category: s.category,
    usageCount: s.usageCount,
    totalQuantity: s.totalUsage,
    totalCost: s.totalCost,
  }));
}

