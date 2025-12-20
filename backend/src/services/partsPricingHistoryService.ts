/**
 * Parts Pricing History Service
 * Tracks pricing history for parts from suppliers and job materials
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const pricingLogger = logger.withContext('PartsPricingHistoryService');

export interface PricingHistoryEntry {
  partId: string;
  supplierId?: string;
  supplierName?: string;
  price: number;
  date: Date;
  source: 'supplier_part' | 'job_material';
  jobId?: string;
  jobNumber?: string;
  notes?: string;
}

export interface PartPricingHistory {
  partId: string;
  partName: string;
  partNumber?: string;
  currentPrice?: number;
  averagePrice: number;
  minPrice: number;
  maxPrice: number;
  priceHistory: PricingHistoryEntry[];
  priceTrend: 'increasing' | 'decreasing' | 'stable';
  priceChange: number; // Percentage change
}

/**
 * Get pricing history for a specific part
 */
export async function getPartPricingHistory(
  partId: string,
  options?: {
    startDate?: Date;
    endDate?: Date;
    supplierId?: string;
  }
): Promise<PartPricingHistory | null> {
  pricingLogger.debug('Getting part pricing history', { partId, options });

  const part = await prisma.part.findUnique({
    where: { id: partId },
    include: {
      supplierParts: {
        where: options?.supplierId ? { supplierId: options.supplierId } : undefined,
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      jobMaterials: {
        where: {
          ...(options?.startDate || options?.endDate ? {
            job: {
              createdAt: {
                ...(options.startDate ? { gte: options.startDate } : {}),
                ...(options.endDate ? { lte: options.endDate } : {}),
              },
            },
          } : {}),
          unitCost: { not: null },
        },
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
      },
    },
  });

  if (!part) {
    return null;
  }

  const history: PricingHistoryEntry[] = [];

  // Add supplier part pricing
  for (const supplierPart of part.supplierParts) {
    if (supplierPart.lastCost) {
      history.push({
        partId: part.id,
        supplierId: supplierPart.supplierId,
        supplierName: supplierPart.supplier.name,
        price: Number(supplierPart.lastCost),
        date: supplierPart.lastCostUpdatedAt || supplierPart.createdAt,
        source: 'supplier_part',
        notes: `Supplier: ${supplierPart.supplier.name}`,
      });
    }
  }

  // Add job material pricing
  for (const jobMaterial of part.jobMaterials) {
    if (jobMaterial.unitCost) {
      history.push({
        partId: part.id,
        price: Number(jobMaterial.unitCost),
        date: jobMaterial.createdAt,
        source: 'job_material',
        jobId: jobMaterial.jobId,
        jobNumber: jobMaterial.job.jobNumber || undefined,
        notes: `Used in job ${jobMaterial.job.jobNumber || jobMaterial.jobId}`,
      });
    }
  }

  // Sort by date
  history.sort((a, b) => a.date.getTime() - b.date.getTime());

  if (history.length === 0) {
    return {
      partId: part.id,
      partName: part.name,
      partNumber: part.partNumber || undefined,
      averagePrice: 0,
      minPrice: 0,
      maxPrice: 0,
      priceHistory: [],
      priceTrend: 'stable',
      priceChange: 0,
    };
  }

  // Calculate statistics
  const prices = history.map(h => h.price);
  const averagePrice = prices.reduce((sum, p) => sum + p, 0) / prices.length;
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  // Get current price (most recent)
  const currentPrice = history[history.length - 1].price;

  // Calculate price trend
  if (history.length < 2) {
    return {
      partId: part.id,
      partName: part.name,
      partNumber: part.partNumber || undefined,
      currentPrice,
      averagePrice,
      minPrice,
      maxPrice,
      priceHistory: history,
      priceTrend: 'stable',
      priceChange: 0,
    };
  }

  const firstPrice = history[0].price;
  const lastPrice = history[history.length - 1].price;
  const priceChange = firstPrice > 0
    ? ((lastPrice - firstPrice) / firstPrice) * 100
    : 0;

  let priceTrend: 'increasing' | 'decreasing' | 'stable' = 'stable';
  if (priceChange > 5) {
    priceTrend = 'increasing';
  } else if (priceChange < -5) {
    priceTrend = 'decreasing';
  }

  return {
    partId: part.id,
    partName: part.name,
    partNumber: part.partNumber || undefined,
    currentPrice,
    averagePrice,
    minPrice,
    maxPrice,
    priceHistory: history,
    priceTrend,
    priceChange,
  };
}

/**
 * Get pricing history for multiple parts
 */
export async function getMultiplePartsPricingHistory(
  partIds: string[],
  options?: {
    startDate?: Date;
    endDate?: Date;
  }
): Promise<Map<string, PartPricingHistory>> {
  pricingLogger.debug('Getting multiple parts pricing history', {
    partCount: partIds.length,
    options,
  });

  const results = new Map<string, PartPricingHistory>();

  for (const partId of partIds) {
    try {
      const history = await getPartPricingHistory(partId, options);
      if (history) {
        results.set(partId, history);
      }
    } catch (error) {
      pricingLogger.error('Error getting pricing history for part', error instanceof Error ? error : new Error(String(error)));
    }
  }

  return results;
}

/**
 * Get parts with significant price changes
 */
export async function getPartsWithPriceChanges(options?: {
  minChangePercent?: number;
  trend?: 'increasing' | 'decreasing';
  limit?: number;
}): Promise<Array<{
  partId: string;
  partName: string;
  priceChange: number;
  priceTrend: 'increasing' | 'decreasing' | 'stable';
  currentPrice?: number;
  previousPrice?: number;
}>> {
  pricingLogger.debug('Getting parts with price changes', { options });

  // Get all parts
  const parts = await prisma.part.findMany({
    select: {
      id: true,
    },
  });

  const partsWithChanges: Array<{
    partId: string;
    partName: string;
    priceChange: number;
    priceTrend: 'increasing' | 'decreasing' | 'stable';
    currentPrice?: number;
    previousPrice?: number;
  }> = [];

  for (const part of parts) {
    const history = await getPartPricingHistory(part.id);

    if (!history || history.priceHistory.length < 2) {
      continue;
    }

    const minChange = options?.minChangePercent || 10;
    const absChange = Math.abs(history.priceChange);

    if (absChange < minChange) {
      continue;
    }

    if (options?.trend && history.priceTrend !== options.trend) {
      continue;
    }

    const previousPrice = history.priceHistory.length >= 2
      ? history.priceHistory[history.priceHistory.length - 2].price
      : undefined;

    partsWithChanges.push({
      partId: history.partId,
      partName: history.partName,
      priceChange: history.priceChange,
      priceTrend: history.priceTrend,
      currentPrice: history.currentPrice,
      previousPrice,
    });
  }

  // Sort by absolute price change
  partsWithChanges.sort((a, b) => Math.abs(b.priceChange) - Math.abs(a.priceChange));

  // Limit
  if (options?.limit) {
    return partsWithChanges.slice(0, options.limit);
  }

  return partsWithChanges;
}

