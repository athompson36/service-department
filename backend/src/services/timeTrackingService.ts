/**
 * Enhanced Time Tracking Service
 * Improved time tracking with reporting, approval workflows, and bulk operations
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const timeLogger = logger.withContext('TimeTrackingService');

export interface TimeEntry {
  id: string;
  userId: string;
  userName: string;
  jobId?: string;
  jobNumber?: string;
  customerName?: string;
  clockInAt: Date;
  clockOutAt?: Date;
  breakMinutes: number;
  totalMinutes: number;
  hours: number;
  hourlyRate?: number;
  totalPay?: number;
  notes?: string;
  isApproved: boolean;
  approvedBy?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface TimeSummary {
  employeeId: string;
  employeeName: string;
  period: {
    start: Date;
    end: Date;
  };
  totalHours: number;
  totalPay: number;
  entries: number;
  approvedHours: number;
  pendingHours: number;
  byJob: Array<{
    jobId: string;
    jobNumber?: string;
    customerName?: string;
    hours: number;
    pay: number;
  }>;
  byDay: Array<{
    date: string;
    hours: number;
    pay: number;
  }>;
}

/**
 * Get time entries for a user
 */
export async function getTimeEntries(
  userId: string,
  options?: {
    startDate?: Date;
    endDate?: Date;
    jobId?: string;
    isApproved?: boolean;
    limit?: number;
  }
): Promise<TimeEntry[]> {
  timeLogger.debug('Getting time entries', { userId, options });

  const where: any = {
    userId,
  };

  if (options?.startDate || options?.endDate) {
    where.clockInAt = {};
    if (options.startDate) {
      where.clockInAt.gte = options.startDate;
    }
    if (options.endDate) {
      where.clockInAt.lte = options.endDate;
    }
  }

  if (options?.jobId) {
    where.jobId = options.jobId;
  }

  if (options?.isApproved !== undefined) {
    where.isApproved = options.isApproved;
  }

  const timeCards = await prisma.timeCard.findMany({
    where,
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
      job: {
        include: {
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      clockInAt: 'desc',
    },
    take: options?.limit,
  });

  return timeCards.map((card: any) => {
    const totalMinutes = card.totalMinutes || 
      (card.clockOutAt
        ? Math.round((card.clockOutAt.getTime() - card.clockInAt.getTime()) / (1000 * 60)) - (card.breakMinutes || 0)
        : 0);

    return {
      id: card.id,
      userId: card.userId,
      userName: `${card.user.firstName} ${card.user.lastName}`,
      jobId: card.jobId || undefined,
      jobNumber: card.job?.jobNumber || undefined,
      customerName: card.job?.customer?.name || undefined,
      clockInAt: card.clockInAt,
      clockOutAt: card.clockOutAt || undefined,
      breakMinutes: card.breakMinutes,
      totalMinutes,
      hours: totalMinutes / 60,
      hourlyRate: card.hourlyRate ? Number(card.hourlyRate) : undefined,
      totalPay: card.hourlyRate ? (totalMinutes / 60) * Number(card.hourlyRate) : undefined,
      notes: card.notes || undefined,
      isApproved: card.isApproved,
      approvedBy: card.approvedBy || undefined,
      approvedAt: card.approvedAt || undefined,
      createdAt: card.createdAt,
      updatedAt: card.updatedAt,
    };
  });
}

/**
 * Get time summary for a user
 */
export async function getTimeSummary(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<TimeSummary> {
  timeLogger.debug('Getting time summary', { userId, startDate, endDate });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!user) {
    throw new Error(`User ${userId} not found`);
  }

  const entries = await getTimeEntries(userId, {
    startDate,
    endDate,
  });

  const totalHours = entries.reduce((sum, e) => sum + e.hours, 0);
  const totalPay = entries.reduce((sum, e) => sum + (e.totalPay || 0), 0);
  const approvedHours = entries
    .filter(e => e.isApproved)
    .reduce((sum, e) => sum + e.hours, 0);
  const pendingHours = entries
    .filter(e => !e.isApproved)
    .reduce((sum, e) => sum + e.hours, 0);

  // Group by job
  const byJobMap = new Map<string, { hours: number; pay: number; jobId: string; jobNumber?: string; customerName?: string }>();
  for (const entry of entries) {
    const key = entry.jobId || 'no-job';
    const existing = byJobMap.get(key) || {
      jobId: entry.jobId || '',
      jobNumber: entry.jobNumber,
      customerName: entry.customerName,
      hours: 0,
      pay: 0,
    };
    existing.hours += entry.hours;
    existing.pay += entry.totalPay || 0;
    byJobMap.set(key, existing);
  }

  // Group by day
  const byDayMap = new Map<string, { hours: number; pay: number }>();
  for (const entry of entries) {
    const date = entry.clockInAt.toISOString().split('T')[0];
    const existing = byDayMap.get(date) || { hours: 0, pay: 0 };
    existing.hours += entry.hours;
    existing.pay += entry.totalPay || 0;
    byDayMap.set(date, existing);
  }

  return {
    employeeId: user.id,
    employeeName: `${user.firstName} ${user.lastName}`,
    period: {
      start: startDate,
      end: endDate,
    },
    totalHours,
    totalPay,
    entries: entries.length,
    approvedHours,
    pendingHours,
    byJob: Array.from(byJobMap.values()),
    byDay: Array.from(byDayMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/**
 * Approve time entries
 */
export async function approveTimeEntries(
  timeCardIds: string[],
  approvedBy: string
): Promise<{ approved: number; errors: string[] }> {
  timeLogger.debug('Approving time entries', { count: timeCardIds.length, approvedBy });

  const errors: string[] = [];
  let approved = 0;

  for (const id of timeCardIds) {
    try {
      await prisma.timeCard.update({
        where: { id },
        data: {
          isApproved: true,
          approvedBy,
          approvedAt: new Date(),
        },
      });
      approved++;
    } catch (error: any) {
      errors.push(`Failed to approve ${id}: ${error.message}`);
    }
  }

  timeLogger.info('Time entries approved', {
    approved,
    errors: errors.length,
  });

  return { approved, errors };
}

/**
 * Edit time entry
 */
export async function editTimeEntry(
  timeCardId: string,
  updates: {
    clockInAt?: Date;
    clockOutAt?: Date;
    breakMinutes?: number;
    notes?: string;
    hourlyRate?: number;
  },
  editedBy: string
): Promise<TimeEntry> {
  timeLogger.debug('Editing time entry', { timeCardId, updates, editedBy });

  const timeCard = await prisma.timeCard.findUnique({
    where: { id: timeCardId },
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
      job: {
        include: {
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  if (!timeCard) {
    throw new Error(`Time card ${timeCardId} not found`);
  }

  // Calculate total minutes if clock out time changed
  let totalMinutes = timeCard.totalMinutes;
  if (updates.clockOutAt || updates.clockInAt) {
    const clockIn = updates.clockInAt || timeCard.clockInAt;
    const clockOut = updates.clockOutAt || timeCard.clockOutAt;
    if (clockOut) {
      const breakMins = updates.breakMinutes !== undefined ? updates.breakMinutes : timeCard.breakMinutes;
      totalMinutes = Math.round((clockOut.getTime() - clockIn.getTime()) / (1000 * 60)) - breakMins;
    }
  }

  const updated = await prisma.timeCard.update({
    where: { id: timeCardId },
    data: {
      clockInAt: updates.clockInAt || timeCard.clockInAt,
      clockOutAt: updates.clockOutAt !== undefined ? updates.clockOutAt : timeCard.clockOutAt,
      breakMinutes: updates.breakMinutes !== undefined ? updates.breakMinutes : timeCard.breakMinutes,
      totalMinutes,
      notes: updates.notes !== undefined ? updates.notes : timeCard.notes,
      hourlyRate: updates.hourlyRate ? updates.hourlyRate.toString() : timeCard.hourlyRate,
      isApproved: false, // Reset approval when edited
      approvedBy: null,
      approvedAt: null,
    },
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
      job: {
        include: {
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  const hours = (updated.totalMinutes || 0) / 60;
  const totalPay = updated.hourlyRate ? hours * Number(updated.hourlyRate) : undefined;

  return {
    id: updated.id,
    userId: updated.userId,
    userName: `${updated.user.firstName} ${updated.user.lastName}`,
    jobId: updated.jobId || undefined,
    jobNumber: updated.job?.jobNumber || undefined,
    customerName: updated.job?.customer?.name || undefined,
    clockInAt: updated.clockInAt,
    clockOutAt: updated.clockOutAt || undefined,
    breakMinutes: updated.breakMinutes,
    totalMinutes: updated.totalMinutes || 0,
    hours,
    hourlyRate: updated.hourlyRate ? Number(updated.hourlyRate) : undefined,
    totalPay,
    notes: updated.notes || undefined,
    isApproved: updated.isApproved,
    approvedBy: updated.approvedBy || undefined,
    approvedAt: updated.approvedAt || undefined,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

/**
 * Get all employees' time summaries
 */
export async function getAllEmployeesTimeSummaries(
  startDate: Date,
  endDate: Date,
  options?: {
    employeeIds?: string[];
    includeApprovedOnly?: boolean;
  }
): Promise<TimeSummary[]> {
  timeLogger.debug('Getting all employees time summaries', { startDate, endDate, options });

  const where: any = {
    role: { in: ['employee', 'admin'] },
    isActive: true,
  };

  if (options?.employeeIds && options.employeeIds.length > 0) {
    where.id = { in: options.employeeIds };
  }

  const employees = await prisma.user.findMany({
    where,
    select: {
      id: true,
    },
  });

  const summaries: TimeSummary[] = [];

  for (const employee of employees) {
    try {
      const summary = await getTimeSummary(employee.id, startDate, endDate);
      if (!options?.includeApprovedOnly || summary.approvedHours > 0) {
        summaries.push(summary);
      }
    } catch (error) {
      timeLogger.error('Error getting time summary', error instanceof Error ? error : new Error(String(error)));
    }
  }

  return summaries.sort((a, b) => b.totalHours - a.totalHours);
}

