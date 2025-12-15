/**
 * Cost Savings Service
 * Calculates and tracks money saved by the app (lower overhead, fees, automation, etc.)
 */

import prisma from '../lib/prisma';
import { Decimal } from '@prisma/client/runtime/library';

export interface CostSavingsCategory {
  category: string;
  totalMonthly: number;
  description: string;
  items: Array<{
    id: string;
    description: string;
    amount: number;
    source?: string;
  }>;
}

export interface MonthlySavingsSummary {
  totalMonthly: number;
  totalYearly: number;
  categories: CostSavingsCategory[];
  breakdown: {
    overhead: number;
    fees: number;
    automation: number;
    timeSavings: number;
    errorReduction: number;
  };
  trends: Array<{
    month: string;
    amount: number;
  }>;
}

/**
 * Calculate total monthly savings from all active cost savings records
 */
export async function calculateMonthlySavings(): Promise<number> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const activeSavings = await prisma.costSavings.findMany({
    where: {
      isActive: true,
      startDate: { lte: now },
      OR: [
        { endDate: null },
        { endDate: { gte: startOfMonth } },
      ],
    },
  });

  let totalMonthly = 0;

  for (const saving of activeSavings) {
    const amount = parseFloat(saving.amount.toString());
    
    if (saving.period === 'monthly') {
      totalMonthly += amount;
    } else if (saving.period === 'yearly') {
      totalMonthly += amount / 12;
    } else if (saving.period === 'one_time') {
      // One-time savings are amortized over 12 months
      totalMonthly += amount / 12;
    }
  }

  return totalMonthly;
}

/**
 * Get detailed monthly savings summary by category
 */
export async function getMonthlySavingsSummary(): Promise<MonthlySavingsSummary> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const activeSavings = await prisma.costSavings.findMany({
    where: {
      isActive: true,
      startDate: { lte: now },
      OR: [
        { endDate: null },
        { endDate: { gte: startOfMonth } },
      ],
    },
    orderBy: {
      category: 'asc',
    },
  });

  const categories: Record<string, CostSavingsCategory> = {};
  const breakdown = {
    overhead: 0,
    fees: 0,
    automation: 0,
    timeSavings: 0,
    errorReduction: 0,
  };

  for (const saving of activeSavings) {
    const amount = parseFloat(saving.amount.toString());
    let monthlyAmount = amount;

    if (saving.period === 'yearly') {
      monthlyAmount = amount / 12;
    } else if (saving.period === 'one_time') {
      monthlyAmount = amount / 12; // Amortized
    }

    // Initialize category if needed
    if (!categories[saving.category]) {
      categories[saving.category] = {
        category: saving.category,
        totalMonthly: 0,
        description: getCategoryDescription(saving.category),
        items: [],
      };
    }

    categories[saving.category].totalMonthly += monthlyAmount;
    categories[saving.category].items.push({
      id: saving.id,
      description: saving.description,
      amount: monthlyAmount,
      source: saving.source || undefined,
    });

    // Update breakdown
    const categoryKey = saving.category as keyof typeof breakdown;
    if (breakdown.hasOwnProperty(categoryKey)) {
      breakdown[categoryKey] += monthlyAmount;
    }
  }

  const totalMonthly = Object.values(categories).reduce(
    (sum, cat) => sum + cat.totalMonthly,
    0
  );

  // Calculate trends (last 6 months)
  const trends = await calculateTrends(6);

  return {
    totalMonthly,
    totalYearly: totalMonthly * 12,
    categories: Object.values(categories),
    breakdown,
    trends,
  };
}

/**
 * Get category description
 */
function getCategoryDescription(category: string): string {
  const descriptions: Record<string, string> = {
    overhead: 'Reduced overhead costs (office space, utilities, etc.)',
    fees: 'Eliminated or reduced fees (payment processing, subscriptions, etc.)',
    automation: 'Automation savings (reduced manual work, errors, etc.)',
    time_savings: 'Time savings converted to monetary value',
    error_reduction: 'Cost savings from reduced errors and rework',
  };
  return descriptions[category] || category;
}

/**
 * Calculate savings trends over time
 */
async function calculateTrends(months: number): Promise<Array<{ month: string; amount: number }>> {
  const trends: Array<{ month: string; amount: number }> = [];
  const now = new Date();

  for (let i = months - 1; i >= 0; i--) {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);

    const savings = await prisma.costSavings.findMany({
      where: {
        isActive: true,
        startDate: { lte: monthEnd },
        OR: [
          { endDate: null },
          { endDate: { gte: monthDate } },
        ],
      },
    });

    let monthlyTotal = 0;
    for (const saving of savings) {
      const amount = parseFloat(saving.amount.toString());
      if (saving.period === 'monthly') {
        monthlyTotal += amount;
      } else if (saving.period === 'yearly') {
        monthlyTotal += amount / 12;
      } else if (saving.period === 'one_time') {
        monthlyTotal += amount / 12;
      }
    }

    trends.push({
      month: monthDate.toISOString().substring(0, 7), // YYYY-MM
      amount: monthlyTotal,
    });
  }

  return trends;
}

/**
 * Create or update a cost savings record
 */
export async function saveCostSavings(data: {
  category: string;
  description: string;
  amount: number;
  calculationMethod?: string;
  source?: string;
  period?: 'monthly' | 'yearly' | 'one_time';
  startDate: Date;
  endDate?: Date;
  notes?: string;
  createdBy?: string;
}): Promise<any> {
  return await prisma.costSavings.create({
    data: {
      category: data.category,
      description: data.description,
      amount: new Decimal(data.amount),
      calculationMethod: data.calculationMethod,
      source: data.source,
      period: data.period || 'monthly',
      startDate: data.startDate,
      endDate: data.endDate,
      notes: data.notes,
      createdBy: data.createdBy,
    },
  });
}

/**
 * Initialize default cost savings if none exist
 * These are estimates based on typical business app savings
 */
export async function initializeDefaultSavings(userId?: string): Promise<void> {
  const existing = await prisma.costSavings.count();
  if (existing > 0) {
    return; // Already initialized
  }

  const now = new Date();
  const defaults = [
    {
      category: 'fees',
      description: 'Reduced payment processing fees (consolidated payment system)',
      amount: 150,
      source: 'payment_processing',
      period: 'monthly' as const,
    },
    {
      category: 'software_subscriptions',
      description: 'Eliminated duplicate software subscriptions',
      amount: 300,
      source: 'software_subscriptions',
      period: 'monthly' as const,
    },
    {
      category: 'automation',
      description: 'Automated invoice generation and processing',
      amount: 200,
      source: 'invoice_automation',
      period: 'monthly' as const,
    },
    {
      category: 'time_savings',
      description: 'Time savings from streamlined workflows (estimated 10 hours/month @ $50/hr)',
      amount: 500,
      source: 'workflow_optimization',
      period: 'monthly' as const,
    },
    {
      category: 'error_reduction',
      description: 'Reduced errors and rework costs',
      amount: 250,
      source: 'error_reduction',
      period: 'monthly' as const,
    },
  ];

  for (const saving of defaults) {
    await prisma.costSavings.create({
      data: {
        ...saving,
        amount: new Decimal(saving.amount),
        startDate: now,
        createdBy: userId,
      },
    });
  }
}

