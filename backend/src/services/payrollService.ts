/**
 * Payroll Service
 * Comprehensive payroll calculation and management system
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { encryptionService } from './encryptionService';

const payrollLogger = logger.withContext('PayrollService');

export interface PayrollCalculationOptions {
  periodStart: Date;
  periodEnd: Date;
  payDate: Date;
  includeUnapprovedTime?: boolean;
  overtimeThreshold?: number; // Hours per week for overtime (default 40)
  doubleTimeThreshold?: number; // Hours per week for double time (default 60)
  overtimeMultiplier?: number; // Overtime rate multiplier (default 1.5)
  doubleTimeMultiplier?: number; // Double time rate multiplier (default 2.0)
}

export interface TaxCalculationResult {
  federalTax: number;
  stateTax: number;
  localTax: number;
  socialSecurityTax: number;
  medicareTax: number;
  totalTaxes: number;
}

export interface PayrollEntryCalculation {
  userId: string;
  regularHours: number;
  overtimeHours: number;
  doubleTimeHours: number;
  ptoHours: number;
  sickHours: number;
  regularRate: number;
  overtimeRate: number;
  doubleTimeRate: number;
  regularEarnings: number;
  overtimeEarnings: number;
  doubleTimeEarnings: number;
  ptoEarnings: number;
  sickEarnings: number;
  bonus: number;
  commission: number;
  grossPay: number;
  taxes: TaxCalculationResult;
  deductions: Array<{
    type: string;
    description?: string;
    amount: number;
    isPreTax: boolean;
    isEmployerPaid: boolean;
  }>;
  netPay: number;
  timeCardIds: string[];
}

/**
 * Calculate taxes for a given gross pay
 */
export async function calculateTaxes(
  grossPay: number,
  state: string,
  payPeriod: 'weekly' | 'biweekly' | 'semimonthly' | 'monthly',
  exemptions: number = 0,
  additionalWithholding: number = 0
): Promise<TaxCalculationResult> {
  // Federal tax brackets (2024)
  const federalBrackets = [
    { min: 0, max: 11000, rate: 0.10 },
    { min: 11000, max: 44725, rate: 0.12 },
    { min: 44725, max: 95375, rate: 0.22 },
    { min: 95375, max: 201050, rate: 0.24 },
    { min: 201050, max: 383900, rate: 0.32 },
    { min: 383900, max: 487450, rate: 0.35 },
    { min: 487450, max: Infinity, rate: 0.37 },
  ];

  // Calculate annualized gross
  const annualMultipliers = {
    weekly: 52,
    biweekly: 26,
    semimonthly: 24,
    monthly: 12,
  };
  const annualGross = grossPay * annualMultipliers[payPeriod];

  // Federal tax calculation (simplified)
  let federalTax = 0;
  let remainingIncome = annualGross - (exemptions * 4850); // Standard deduction per exemption
  for (const bracket of federalBrackets) {
    if (remainingIncome <= 0) break;
    const taxableInBracket = Math.min(remainingIncome, bracket.max - bracket.min);
    federalTax += taxableInBracket * bracket.rate;
    remainingIncome -= taxableInBracket;
  }
  federalTax = (federalTax / annualMultipliers[payPeriod]) + additionalWithholding;

  // Social Security (6.2% up to $168,600 for 2024)
  const socialSecurityWageBase = 168600;
  const socialSecurityTaxable = Math.min(grossPay * annualMultipliers[payPeriod], socialSecurityWageBase);
  const socialSecurityTax = (socialSecurityTaxable * 0.062) / annualMultipliers[payPeriod];

  // Medicare (1.45% base, 0.9% additional for high earners)
  const medicareBaseTax = grossPay * 0.0145;
  const medicareAdditionalTax = annualGross > 200000 
    ? ((annualGross - 200000) * 0.009) / annualMultipliers[payPeriod]
    : 0;
  const medicareTax = medicareBaseTax + medicareAdditionalTax;

  // State tax (simplified - would need state-specific tables)
  const stateTaxRates: Record<string, number> = {
    'CA': 0.013, 'NY': 0.0109, 'TX': 0, 'FL': 0, 'IL': 0.0495,
    'PA': 0.0307, 'OH': 0.0399, 'GA': 0.0575, 'NC': 0.0525, 'MI': 0.0425,
  };
  const stateTaxRate = stateTaxRates[state] ?? 0.05; // Default 5% (preserves 0% for TX/FL)
  const stateTax = grossPay * stateTaxRate;

  // Local tax (simplified - typically 1-3%)
  const localTax = grossPay * 0.01; // 1% default

  return {
    federalTax: Math.max(0, federalTax),
    stateTax: Math.max(0, stateTax),
    localTax: Math.max(0, localTax),
    socialSecurityTax: Math.max(0, socialSecurityTax),
    medicareTax: Math.max(0, medicareTax),
    totalTaxes: Math.max(0, federalTax + stateTax + localTax + socialSecurityTax + medicareTax),
  };
}

/**
 * Calculate payroll entry for an employee
 */
export async function calculatePayrollEntry(
  userId: string,
  options: PayrollCalculationOptions
): Promise<PayrollEntryCalculation> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      timeCards: {
        where: {
          clockInAt: {
            gte: options.periodStart,
            lte: options.periodEnd,
          },
          isApproved: options.includeUnapprovedTime ? undefined : true,
          payrollEntryId: null, // Not already included in payroll
        },
        include: {
          job: true,
        },
      },
    },
  });

  if (!user) {
    throw new Error(`User ${userId} not found`);
  }

  const overtimeThreshold = options.overtimeThreshold || 40;
  const doubleTimeThreshold = options.doubleTimeThreshold || 60;
  const overtimeMultiplier = options.overtimeMultiplier || 1.5;
  const doubleTimeMultiplier = options.doubleTimeMultiplier || 2.0;

  // Group time cards by week
  const weeklyHours: Record<string, number> = {};
  let totalRegularHours = 0;
  let totalOvertimeHours = 0;
  let totalDoubleTimeHours = 0;
  const timeCardIds: string[] = [];

  for (const timeCard of user.timeCards) {
    if (!timeCard.clockOutAt || !timeCard.totalMinutes) continue;

    const hours = timeCard.totalMinutes / 60;
    const weekKey = getWeekKey(timeCard.clockInAt);
    weeklyHours[weekKey] = (weeklyHours[weekKey] || 0) + hours;

    // Determine if overtime or double time
    const weekHours = weeklyHours[weekKey];
    if (weekHours > doubleTimeThreshold) {
      const doubleTimeHours = Math.min(hours, weekHours - doubleTimeThreshold);
      const overtimeHours = Math.max(0, Math.min(hours - doubleTimeHours, weekHours - overtimeThreshold - doubleTimeHours));
      const regularHours = hours - overtimeHours - doubleTimeHours;

      totalRegularHours += regularHours;
      totalOvertimeHours += overtimeHours;
      totalDoubleTimeHours += doubleTimeHours;
    } else if (weekHours > overtimeThreshold) {
      const overtimeHours = Math.min(hours, weekHours - overtimeThreshold);
      const regularHours = hours - overtimeHours;

      totalRegularHours += regularHours;
      totalOvertimeHours += overtimeHours;
    } else {
      totalRegularHours += hours;
    }

    timeCardIds.push(timeCard.id);
  }

  // Determine rates (use job rate if override, otherwise employee rate)
  let regularRate = Number(user.hourlyRate || 0);
  for (const timeCard of user.timeCards) {
    if (timeCard.job?.laborRateOverride && timeCard.job.laborRate) {
      regularRate = Number(timeCard.job.laborRate);
      break;
    } else if (timeCard.hourlyRate) {
      regularRate = Number(timeCard.hourlyRate);
    }
  }

  const overtimeRate = regularRate * overtimeMultiplier;
  const doubleTimeRate = regularRate * doubleTimeMultiplier;

  // Calculate earnings (handle both hourly and salaried employees)
  const payPeriod = getPayPeriod(options.periodStart, options.periodEnd);
  const salaryPeriodsPerYear: Record<string, number> = {
    weekly: 52,
    biweekly: 26,
    semimonthly: 24,
    monthly: 12,
  };
  let regularEarnings = totalRegularHours * regularRate;
  if (user.payType === 'salary' && user.salary && regularEarnings === 0) {
    regularEarnings = Number(user.salary) / (salaryPeriodsPerYear[payPeriod] || 26);
  }
  const overtimeEarnings = totalOvertimeHours * overtimeRate;
  const doubleTimeEarnings = totalDoubleTimeHours * doubleTimeRate;
  const ptoEarnings = 0; // Would need PTO tracking
  const sickEarnings = 0; // Would need sick time tracking
  const bonus = 0; // Manual entry
  const commission = 0; // Would need commission calculation

  const grossPay = regularEarnings + overtimeEarnings + doubleTimeEarnings + 
                   ptoEarnings + sickEarnings + bonus + commission;

  // Calculate taxes
  const taxes = await calculateTaxes(
    grossPay,
    user.state || 'CA',
    payPeriod,
    0, // exemptions - would come from employee settings
    0  // additional withholding
  );

  // Get deductions (from employee settings or payroll config)
  const deductions: Array<{
    type: string;
    description?: string;
    amount: number;
    isPreTax: boolean;
    isEmployerPaid: boolean;
  }> = [];

  // Calculate pre-tax deductions
  const preTaxDeductions = deductions
    .filter(d => d.isPreTax)
    .reduce((sum, d) => sum + d.amount, 0);
  const taxableGross = grossPay - preTaxDeductions;

  // Recalculate taxes on taxable gross
  const adjustedTaxes = await calculateTaxes(
    taxableGross,
    user.state || 'CA',
    payPeriod,
    0,
    0
  );

  // Post-tax deductions
  const postTaxDeductions = deductions
    .filter(d => !d.isPreTax)
    .reduce((sum, d) => sum + d.amount, 0);

  const totalDeductions = preTaxDeductions + postTaxDeductions;
  const netPay = grossPay - adjustedTaxes.totalTaxes - totalDeductions;

  return {
    userId,
    regularHours: totalRegularHours,
    overtimeHours: totalOvertimeHours,
    doubleTimeHours: totalDoubleTimeHours,
    ptoHours: 0,
    sickHours: 0,
    regularRate,
    overtimeRate,
    doubleTimeRate,
    regularEarnings,
    overtimeEarnings,
    doubleTimeEarnings,
    ptoEarnings,
    sickEarnings,
    bonus,
    commission,
    grossPay,
    taxes: adjustedTaxes,
    deductions,
    netPay,
    timeCardIds,
  };
}

/**
 * Create a payroll run
 */
export async function createPayrollRun(
  options: PayrollCalculationOptions,
  employeeIds?: string[]
): Promise<string> {
  // Generate run number
  const year = options.payDate.getFullYear();
  const existingRuns = await prisma.payrollRun.count({
    where: {
      payDate: {
        gte: new Date(year, 0, 1),
        lt: new Date(year + 1, 0, 1),
      },
    },
  });
  const runNumber = `PR-${year}-${String(existingRuns + 1).padStart(3, '0')}`;

  // Get employees to process
  const employees = employeeIds
    ? await prisma.user.findMany({
        where: {
          id: { in: employeeIds },
          isActive: true,
          payType: { not: null },
        },
      })
    : await prisma.user.findMany({
        where: {
          isActive: true,
          payType: { not: null },
        },
      });

  // Create payroll run
  const payrollRun = await prisma.payrollRun.create({
    data: {
      runNumber,
      periodStart: options.periodStart,
      periodEnd: options.periodEnd,
      payDate: options.payDate,
      status: 'draft',
      employeeCount: employees.length,
    },
  });

  // Calculate entries for each employee
  const entries = [];
  let totalGross = 0;
  let totalDeductions = 0;
  let totalNet = 0;

  for (const employee of employees) {
    try {
      const calculation = await calculatePayrollEntry(employee.id, options);

      // Get employee's primary bank account
      const bankAccount = await prisma.employeeBankAccount.findFirst({
        where: {
          userId: employee.id,
          isPrimary: true,
          isActive: true,
        },
      });

      // Get YTD totals
      const previousEntries = await prisma.payrollEntry.findMany({
        where: {
          userId: employee.id,
          payrollRun: {
            payDate: {
              lt: options.payDate,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 1,
      });

      const previousYtd = previousEntries[0] || null;

      const entry = await prisma.payrollEntry.create({
        data: {
          payrollRunId: payrollRun.id,
          userId: employee.id,
          regularHours: calculation.regularHours,
          overtimeHours: calculation.overtimeHours,
          doubleTimeHours: calculation.doubleTimeHours,
          ptoHours: calculation.ptoHours,
          sickHours: calculation.sickHours,
          regularRate: calculation.regularRate,
          overtimeRate: calculation.overtimeRate,
          doubleTimeRate: calculation.doubleTimeRate,
          regularEarnings: calculation.regularEarnings,
          overtimeEarnings: calculation.overtimeEarnings,
          doubleTimeEarnings: calculation.doubleTimeEarnings,
          ptoEarnings: calculation.ptoEarnings,
          sickEarnings: calculation.sickEarnings,
          bonus: calculation.bonus,
          commission: calculation.commission,
          grossPay: calculation.grossPay,
          federalTax: calculation.taxes.federalTax,
          stateTax: calculation.taxes.stateTax,
          localTax: calculation.taxes.localTax,
          socialSecurityTax: calculation.taxes.socialSecurityTax,
          medicareTax: calculation.taxes.medicareTax,
          totalTaxes: calculation.taxes.totalTaxes,
          totalDeductions: calculation.deductions.reduce((sum, d) => sum + d.amount, 0),
          netPay: calculation.netPay,
          paymentMethod: bankAccount ? 'direct_deposit' : 'check',
          bankAccountId: bankAccount?.id,
          ytdGross: Number(previousYtd?.ytdGross ?? 0) + calculation.grossPay,
          ytdTaxes: Number(previousYtd?.ytdTaxes ?? 0) + calculation.taxes.totalTaxes,
          ytdDeductions: Number(previousYtd?.ytdDeductions ?? 0) + calculation.deductions.reduce((sum, d) => sum + d.amount, 0),
          ytdNet: Number(previousYtd?.ytdNet ?? 0) + calculation.netPay,
        },
      });

      // Create deductions
      for (const deduction of calculation.deductions) {
        await prisma.payrollDeduction.create({
          data: {
            payrollEntryId: entry.id,
            type: deduction.type,
            description: deduction.description,
            amount: deduction.amount,
            isPreTax: deduction.isPreTax,
            isEmployerPaid: deduction.isEmployerPaid,
          },
        });
      }

      // Link time cards
      if (calculation.timeCardIds.length > 0) {
        await prisma.timeCard.updateMany({
          where: {
            id: { in: calculation.timeCardIds },
          },
          data: {
            payrollEntryId: entry.id,
          },
        });
      }

      totalGross += Number(calculation.grossPay);
      totalDeductions += calculation.deductions.reduce((sum, d) => sum + d.amount, 0);
      totalNet += calculation.netPay;
      entries.push(entry);
    } catch (error) {
      payrollLogger.error(`Error calculating payroll for employee ${employee.id}`, error instanceof Error ? error : new Error(String(error)));
    }
  }

  // Update payroll run totals
  await prisma.payrollRun.update({
    where: { id: payrollRun.id },
    data: {
      totalGross,
      totalDeductions,
      totalNet,
      status: 'calculated',
      calculatedAt: new Date(),
    },
  });

  return payrollRun.id;
}

/**
 * Process payroll payments
 */
export async function processPayrollPayments(
  payrollRunId: string,
  paymentMethod: 'direct_deposit' | 'check' | 'online_payment' = 'direct_deposit'
): Promise<void> {
  const payrollRun = await prisma.payrollRun.findUnique({
    where: { id: payrollRunId },
    include: {
      entries: {
        include: {
          user: true,
          bankAccount: true,
        },
      },
    },
  });

  if (!payrollRun) {
    throw new Error(`Payroll run ${payrollRunId} not found`);
  }

  if (payrollRun.status !== 'approved') {
    throw new Error('Payroll run must be approved before processing');
  }

  // Process each entry
  for (const entry of payrollRun.entries) {
    try {
      if (entry.paymentStatus === 'paid') continue;

      if (paymentMethod === 'direct_deposit' && entry.bankAccount) {
        // Process direct deposit (would integrate with bank API)
        await processDirectDeposit(entry);
      } else if (paymentMethod === 'online_payment') {
        // Process online payment (Stripe, PayPal, Square)
        await processOnlinePayment(entry);
      } else {
        // Generate check
        entry.paymentMethod = 'check';
        await prisma.payrollEntry.update({
          where: { id: entry.id },
          data: {
            paymentMethod: 'check',
            paymentStatus: 'pending',
          },
        });
      }
    } catch (error) {
      payrollLogger.error(`Error processing payment for entry ${entry.id}`, error instanceof Error ? error : new Error(String(error)));
      await prisma.payrollEntry.update({
        where: { id: entry.id },
        data: {
          paymentStatus: 'failed',
        },
      });
    }
  }

  // Update payroll run status
  await prisma.payrollRun.update({
    where: { id: payrollRunId },
    data: {
      status: 'processing',
      processedAt: new Date(),
    },
  });
}

/**
 * Process direct deposit
 */
async function processDirectDeposit(entry: any): Promise<void> {
  // This would integrate with bank API (ACH, Plaid, etc.)
  // For now, mark as processing
  await prisma.payrollEntry.update({
    where: { id: entry.id },
    data: {
      paymentStatus: 'processing',
    },
  });

  // Simulate processing delay
  setTimeout(async () => {
    await prisma.payrollEntry.update({
      where: { id: entry.id },
      data: {
        paymentStatus: 'paid',
        paidAt: new Date(),
      },
    });
  }, 1000);
}

/**
 * Process online payment
 */
async function processOnlinePayment(entry: any): Promise<void> {
  // This would integrate with payment processors (Stripe, PayPal, Square)
  // For now, mark as processing and simulate payment
  await prisma.payrollEntry.update({
    where: { id: entry.id },
    data: {
      paymentStatus: 'processing',
      paymentProcessor: 'stripe', // Would be configurable
    },
  });

  try {
    // In production, this would:
    // 1. Create a payment intent using paymentProcessingService
    // 2. Process the payment through Stripe/PayPal/Square
    // 3. Update the entry with the transaction ID
    
    payrollLogger.info(`Processing online payment for entry ${entry.id}`, {
      amount: Number(entry.netPay),
      userId: entry.userId,
    });

    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // In production, this would come from the payment processor response
    const transactionId = `pay_${Date.now()}_${entry.id}`;

    await prisma.payrollEntry.update({
      where: { id: entry.id },
      data: {
        paymentStatus: 'paid',
        paidAt: new Date(),
        paymentProcessorId: transactionId,
      },
    });
  } catch (error) {
    payrollLogger.error(`Error processing online payment for entry ${entry.id}`, error instanceof Error ? error : new Error(String(error)));
    await prisma.payrollEntry.update({
      where: { id: entry.id },
      data: {
        paymentStatus: 'failed',
      },
    });
    throw error;
  }
}

/**
 * Helper functions
 */
function getWeekKey(date: Date): string {
  const year = date.getFullYear();
  const week = getWeekNumber(date);
  return `${year}-W${week}`;
}

function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

function getPayPeriod(start: Date, end: Date): 'weekly' | 'biweekly' | 'semimonthly' | 'monthly' {
  const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (days <= 7) return 'weekly';
  if (days <= 15) return 'biweekly';
  if (days <= 16) return 'semimonthly';
  return 'monthly';
}

