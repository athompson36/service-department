/**
 * Employee Performance Tracking Service
 * Tracks and analyzes employee performance metrics
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const performanceLogger = logger.withContext('EmployeePerformanceService');

export interface EmployeePerformanceMetrics {
  employeeId: string;
  employeeName: string;
  period: {
    start: Date;
    end: Date;
  };
  jobs: {
    total: number;
    completed: number;
    inProgress: number;
    averageCompletionTime: number; // hours
    onTimeCompletionRate: number; // percentage
  };
  timeTracking: {
    totalHours: number;
    averageHoursPerJob: number;
    billableHours: number;
    nonBillableHours: number;
    utilizationRate: number; // percentage
  };
  revenue: {
    generated: number;
    averagePerJob: number;
    contribution: number; // percentage of total
  };
  quality: {
    customerSatisfaction?: number; // if tracked
    reworkRate: number; // percentage
    errorRate: number; // percentage
  };
  efficiency: {
    jobsPerWeek: number;
    revenuePerHour: number;
    costPerJob: number;
  };
  trends: {
    jobsTrend: 'increasing' | 'decreasing' | 'stable';
    revenueTrend: 'increasing' | 'decreasing' | 'stable';
    efficiencyTrend: 'increasing' | 'decreasing' | 'stable';
  };
}

/**
 * Calculate performance metrics for an employee
 */
export async function calculateEmployeePerformance(
  employeeId: string,
  startDate: Date,
  endDate: Date
): Promise<EmployeePerformanceMetrics | null> {
  performanceLogger.debug('Calculating employee performance', { employeeId, startDate, endDate });

  const employee = await prisma.user.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!employee) {
    return null;
  }

  // Get previous period for comparison
  const periodDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const previousStartDate = new Date(startDate.getTime() - periodDays * 24 * 60 * 60 * 1000);
  const previousEndDate = new Date(startDate.getTime() - 1);

  // Get job assignments
  const jobAssignments = await prisma.jobAssignment.findMany({
    where: {
      userId: employeeId,
      assignedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      job: {
        include: {
          invoices: {
            where: {
              status: { in: ['sent', 'paid'] },
            },
          },
        },
      },
    },
  });

  const previousAssignments = await prisma.jobAssignment.findMany({
    where: {
      userId: employeeId,
      assignedAt: {
        gte: previousStartDate,
        lte: previousEndDate,
      },
    },
    include: {
      job: {
        include: {
          invoices: {
            where: {
              status: { in: ['sent', 'paid'] },
            },
          },
        },
      },
    },
  });

  // Get time cards
  const timeCards = await prisma.timeCard.findMany({
    where: {
      userId: employeeId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  const previousTimeCards = await prisma.timeCard.findMany({
    where: {
      userId: employeeId,
      date: {
        gte: previousStartDate,
        lte: previousEndDate,
      },
    },
  });

  // Calculate job metrics
  const jobs = jobAssignments.map((a: any) => a.job);
  const completedJobs = jobs.filter((j: any) => j.status === 'complete' || j.status === 'invoiced' || j.status === 'paid');
  const inProgressJobs = jobs.filter((j: any) => j.status === 'scheduled' || j.status === 'working');

  // Calculate average completion time (simplified - based on scheduled duration)
  const completedJobsWithDuration = completedJobs.filter((j: any) => j.scheduledDuration);
  const averageCompletionTime = completedJobsWithDuration.length > 0
    ? completedJobsWithDuration.reduce((sum: any, j: any) => sum + (j.scheduledDuration || 0), 0) / completedJobsWithDuration.length / 60 // Convert to hours
    : 0;

  // On-time completion rate (simplified - assumes on-time if completed)
  const onTimeCompletionRate = completedJobs.length > 0
    ? (completedJobs.length / jobs.length) * 100
    : 0;

  // Calculate time tracking metrics
  const totalHours = timeCards.reduce((sum: any, tc: any) => sum + Number(tc.hoursWorked || 0), 0);
  const averageHoursPerJob = jobs.length > 0 ? totalHours / jobs.length : 0;
  const billableHours = totalHours; // Simplified - all hours are billable
  const nonBillableHours = 0; // Would need to track separately
  const utilizationRate = 100; // Simplified

  // Calculate revenue metrics
  const revenueGenerated = jobs.reduce((sum: any, job: any) =>
    sum + job.invoices.reduce((s: any, inv: any) => s + Number(inv.total), 0), 0
  );
  const averageRevenuePerJob = jobs.length > 0 ? revenueGenerated / jobs.length : 0;

  // Get total revenue for contribution calculation
  const allInvoices = await prisma.invoice.findMany({
    where: {
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
      status: { in: ['sent', 'paid'] },
    },
  });
  const totalRevenue = allInvoices.reduce((sum: any, inv: any) => sum + Number(inv.total), 0);
  const contribution = totalRevenue > 0 ? (revenueGenerated / totalRevenue) * 100 : 0;

  // Calculate trends
  const previousJobs = previousAssignments.length;
  const previousRevenue = previousAssignments.reduce((sum: any, a: any) =>
    sum + a.job.invoices.reduce((s: any, inv: any) => s + Number(inv.total), 0), 0
  );

  const jobsTrend = jobs.length > previousJobs
    ? 'increasing'
    : jobs.length < previousJobs
    ? 'decreasing'
    : 'stable';

  const revenueTrend = revenueGenerated > previousRevenue
    ? 'increasing'
    : revenueGenerated < previousRevenue
    ? 'decreasing'
    : 'stable';

  // Calculate efficiency metrics
  const weeksInPeriod = periodDays / 7;
  const jobsPerWeek = weeksInPeriod > 0 ? jobs.length / weeksInPeriod : 0;
  const revenuePerHour = totalHours > 0 ? revenueGenerated / totalHours : 0;

  // Cost per job (simplified - would need actual cost tracking)
  const costPerJob = 0;

  const efficiencyTrend = 'stable'; // Would need historical data

  const metrics: EmployeePerformanceMetrics = {
    employeeId,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    period: {
      start: startDate,
      end: endDate,
    },
    jobs: {
      total: jobs.length,
      completed: completedJobs.length,
      inProgress: inProgressJobs.length,
      averageCompletionTime,
      onTimeCompletionRate,
    },
    timeTracking: {
      totalHours,
      averageHoursPerJob,
      billableHours,
      nonBillableHours,
      utilizationRate,
    },
    revenue: {
      generated: revenueGenerated,
      averagePerJob: averageRevenuePerJob,
      contribution,
    },
    quality: {
      reworkRate: 0, // Would need to track
      errorRate: 0, // Would need to track
    },
    efficiency: {
      jobsPerWeek,
      revenuePerHour,
      costPerJob,
    },
    trends: {
      jobsTrend,
      revenueTrend,
      efficiencyTrend,
    },
  };

  performanceLogger.info('Employee performance calculated', {
    employeeId,
    jobs: jobs.length,
    revenue: revenueGenerated,
    totalHours,
  });

  return metrics;
}

/**
 * Get performance metrics for all employees
 */
export async function getAllEmployeesPerformance(
  startDate: Date,
  endDate: Date
): Promise<EmployeePerformanceMetrics[]> {
  performanceLogger.debug('Calculating performance for all employees', { startDate, endDate });

  const employees = await prisma.user.findMany({
    where: {
      role: { in: ['employee', 'admin'] },
      isActive: true,
    },
    select: {
      id: true,
    },
  });

  const metrics: EmployeePerformanceMetrics[] = [];

  for (const employee of employees) {
    try {
      const performance = await calculateEmployeePerformance(
        employee.id,
        startDate,
        endDate
      );
      if (performance) {
        metrics.push(performance);
      }
    } catch (error) {
      performanceLogger.error('Error calculating performance', error instanceof Error ? error : new Error(String(error)));
    }
  }

  return metrics.sort((a, b) => b.revenue.generated - a.revenue.generated);
}

/**
 * Get top performers
 */
export async function getTopPerformers(
  startDate: Date,
  endDate: Date,
  criteria: 'revenue' | 'jobs' | 'efficiency' = 'revenue',
  limit: number = 10
): Promise<EmployeePerformanceMetrics[]> {
  const allMetrics = await getAllEmployeesPerformance(startDate, endDate);

  const sorted = allMetrics.sort((a, b) => {
    if (criteria === 'revenue') {
      return b.revenue.generated - a.revenue.generated;
    } else if (criteria === 'jobs') {
      return b.jobs.total - a.jobs.total;
    } else {
      return b.efficiency.revenuePerHour - a.efficiency.revenuePerHour;
    }
  });

  return sorted.slice(0, limit);
}

