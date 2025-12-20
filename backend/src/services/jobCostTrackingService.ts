/**
 * Job Cost Tracking Service
 * Tracks and calculates all costs associated with a job
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const costLogger = logger.withContext('JobCostTrackingService');

export interface JobCostBreakdown {
  jobId: string;
  jobNumber?: string;
  materials: {
    total: number;
    truckStock: number;
    purchaseOrder: number;
    items: Array<{
      partId: string;
      partName: string;
      quantity: number;
      unitCost: number;
      totalCost: number;
      source: string;
    }>;
  };
  labor: {
    total: number;
    hours: number;
    rate: number;
    timeCards: Array<{
      id: string;
      employeeId: string;
      employeeName: string;
      hours: number;
      rate: number;
      cost: number;
    }>;
  };
  overhead: {
    total: number;
    travel: number;
    equipment: number;
    other: number;
  };
  supplierInvoices: {
    total: number;
    invoices: Array<{
      id: string;
      invoiceNumber: string;
      supplierName: string;
      amount: number;
      status: string;
    }>;
  };
  totalCost: number;
  revenue: number;
  profit: number;
  profitMargin: number; // percentage
}

/**
 * Calculate comprehensive cost breakdown for a job
 */
export async function calculateJobCosts(jobId: string): Promise<JobCostBreakdown> {
  costLogger.debug('Calculating job costs', { jobId });

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      materials: {
        include: {
          part: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      timeCards: {
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      },
      purchaseOrders: {
        include: {
          supplierInvoices: {
            include: {
              supplier: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
      invoices: {
        where: {
          status: { in: ['sent', 'paid'] },
        },
      },
    },
  });

  if (!job) {
    throw new Error(`Job ${jobId} not found`);
  }

  // Calculate materials costs
  let materialsTotal = 0;
  let truckStockTotal = 0;
  let purchaseOrderTotal = 0;
  const materialItems: JobCostBreakdown['materials']['items'] = [];

  for (const material of job.materials) {
    const unitCost = material.unitCost ? Number(material.unitCost) : 0;
    const quantity = Number(material.quantity);
    const totalCost = unitCost * quantity;

    materialsTotal += totalCost;

    if (material.source === 'TRUCK_STOCK') {
      truckStockTotal += totalCost;
    } else if (material.source === 'PURCHASE_ORDER') {
      purchaseOrderTotal += totalCost;
    }

    materialItems.push({
      partId: material.partId,
      partName: material.part.name,
      quantity,
      unitCost,
      totalCost,
      source: material.source,
    });
  }

  // Calculate labor costs
  let laborTotal = 0;
  const timeCardEntries: JobCostBreakdown['labor']['timeCards'] = [];
  let totalHours = 0;

  for (const timeCard of job.timeCards) {
    // Use timeCard rate if available, otherwise estimate
    const rate = timeCard.hourlyRate ? Number(timeCard.hourlyRate) : 50; // Default $50/hr
    const hours = timeCard.hoursWorked ? Number(timeCard.hoursWorked) : 0;
    const cost = rate * hours;

    laborTotal += cost;
    totalHours += hours;

    timeCardEntries.push({
      id: timeCard.id,
      employeeId: timeCard.userId,
      employeeName: `${timeCard.user.firstName} ${timeCard.user.lastName}`,
      hours,
      rate,
      cost,
    });
  }

  // Calculate average rate
  const averageRate = totalHours > 0 ? laborTotal / totalHours : 0;

  // Calculate overhead (travel time, equipment, etc.)
  // For now, estimate travel cost based on estimatedTravelTime
  const travelHours = job.estimatedTravelTime ? job.estimatedTravelTime / 60 : 0;
  const travelCost = travelHours * averageRate; // Use average labor rate for travel

  const overhead = {
    total: travelCost,
    travel: travelCost,
    equipment: 0, // Could be tracked separately in the future
    other: 0, // Could be tracked separately in the future
  };

  // Calculate supplier invoice costs
  let supplierInvoiceTotal = 0;
  const supplierInvoices: JobCostBreakdown['supplierInvoices']['invoices'] = [];

  for (const po of job.purchaseOrders) {
    for (const invoice of po.supplierInvoices) {
      const amount = Number(invoice.amount);
      supplierInvoiceTotal += amount;

      supplierInvoices.push({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        supplierName: invoice.supplier.name,
        amount,
        status: invoice.status,
      });
    }
  }

  // Calculate total cost
  const totalCost = materialsTotal + laborTotal + overhead.total + supplierInvoiceTotal;

  // Calculate revenue (from invoices)
  const revenue = job.invoices.reduce((sum: any, inv: any) => sum + Number(inv.total), 0);

  // Calculate profit
  const profit = revenue - totalCost;
  const profitMargin = revenue > 0 ? (profit / revenue) * 100 : 0;

  const breakdown: JobCostBreakdown = {
    jobId,
    jobNumber: job.jobNumber || undefined,
    materials: {
      total: materialsTotal,
      truckStock: truckStockTotal,
      purchaseOrder: purchaseOrderTotal,
      items: materialItems,
    },
    labor: {
      total: laborTotal,
      hours: totalHours,
      rate: averageRate,
      timeCards: timeCardEntries,
    },
    overhead,
    supplierInvoices: {
      total: supplierInvoiceTotal,
      invoices: supplierInvoices,
    },
    totalCost,
    revenue,
    profit,
    profitMargin,
  };

  costLogger.info('Job costs calculated', {
    jobId,
    totalCost,
    revenue,
    profit,
    profitMargin: `${profitMargin.toFixed(2)}%`,
  });

  return breakdown;
}

/**
 * Get cost summary for multiple jobs
 */
export async function getJobsCostSummary(jobIds: string[]): Promise<{
  jobs: Array<{
    jobId: string;
    jobNumber?: string;
    totalCost: number;
    revenue: number;
    profit: number;
    profitMargin: number;
  }>;
  totals: {
    totalCost: number;
    totalRevenue: number;
    totalProfit: number;
    averageProfitMargin: number;
  };
}> {
  costLogger.debug('Calculating cost summary for multiple jobs', { jobCount: jobIds.length });

  const jobs = [];
  let totalCost = 0;
  let totalRevenue = 0;

  for (const jobId of jobIds) {
    try {
      const breakdown = await calculateJobCosts(jobId);
      jobs.push({
        jobId: breakdown.jobId,
        jobNumber: breakdown.jobNumber,
        totalCost: breakdown.totalCost,
        revenue: breakdown.revenue,
        profit: breakdown.profit,
        profitMargin: breakdown.profitMargin,
      });

      totalCost += breakdown.totalCost;
      totalRevenue += breakdown.revenue;
    } catch (error) {
      costLogger.error('Error calculating costs for job', error instanceof Error ? error : new Error(String(error)));
    }
  }

  const totalProfit = totalRevenue - totalCost;
  const averageProfitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  return {
    jobs,
    totals: {
      totalCost,
      totalRevenue,
      totalProfit,
      averageProfitMargin,
    },
  };
}

/**
 * Get cost trends over time
 */
export async function getCostTrends(options?: {
  startDate?: Date;
  endDate?: Date;
  groupBy?: 'day' | 'week' | 'month';
}): Promise<Array<{
  period: string;
  totalCost: number;
  totalRevenue: number;
  totalProfit: number;
  jobCount: number;
}>> {
  costLogger.debug('Getting cost trends', { options });

  const startDate = options?.startDate || new Date(Date.now() - 90 * 24 * 60 * 60 * 1000); // Last 90 days
  const endDate = options?.endDate || new Date();
  const groupBy = options?.groupBy || 'week';

  // Get jobs in date range
  const jobs = await prisma.job.findMany({
    where: {
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      id: true,
      createdAt: true,
    },
  });

  // Group by period
  const trends = new Map<string, {
    totalCost: number;
    totalRevenue: number;
    jobCount: number;
  }>();

  for (const job of jobs) {
    try {
      const breakdown = await calculateJobCosts(job.id);
      
      // Determine period key based on groupBy
      let periodKey: string;
      const date = new Date(job.createdAt);
      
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
          totalCost: 0,
          totalRevenue: 0,
          jobCount: 0,
        });
      }

      const trend = trends.get(periodKey)!;
      trend.totalCost += breakdown.totalCost;
      trend.totalRevenue += breakdown.revenue;
      trend.jobCount += 1;
    } catch (error) {
      costLogger.error('Error calculating costs for trend', error instanceof Error ? error : new Error(String(error)));
    }
  }

  // Convert to array and calculate profit
  const result = Array.from(trends.entries())
    .map(([period, data]) => ({
      period,
      totalCost: data.totalCost,
      totalRevenue: data.totalRevenue,
      totalProfit: data.totalRevenue - data.totalCost,
      jobCount: data.jobCount,
    }))
    .sort((a, b) => a.period.localeCompare(b.period));

  return result;
}

