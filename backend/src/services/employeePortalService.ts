/**
 * Employee Portal Service
 * Provides employee-facing endpoints for viewing schedules, time cards, performance, etc.
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { getEmployeeSchedule as getEmployeeScheduleFromService } from './employeeSchedulingService';
import { getTimeEntries, getTimeSummary } from './timeTrackingService';
import { calculateEmployeePerformance } from './employeePerformanceService';

const portalLogger = logger.withContext('EmployeePortalService');

export interface EmployeePortalDashboard {
  employeeId: string;
  employeeName: string;
  today: {
    schedule: Array<{
      start: Date;
      end: Date;
      jobId?: string;
      jobNumber?: string;
      customerName?: string;
      type: 'scheduled' | 'available' | 'time-off' | 'break';
    }>;
    isClockedIn: boolean;
    currentTimeCard?: {
      id: string;
      clockInAt: Date;
      jobId?: string;
      jobNumber?: string;
      breakMinutes: number;
    };
  };
  thisWeek: {
    scheduledHours: number;
    workedHours: number;
    jobs: number;
  };
  thisMonth: {
    scheduledHours: number;
    workedHours: number;
    jobs: number;
    earnings?: number;
  };
  upcoming: {
    jobs: Array<{
      id: string;
      jobNumber?: string;
      customerName: string;
      scheduledFor: Date;
      scheduledDuration: number;
      address: string;
    }>;
    timeOff: Array<{
      id: string;
      startDate: Date;
      endDate: Date;
      type: string;
      status: string;
    }>;
  };
  performance: {
    averageRating?: number;
    jobsCompleted: number;
    onTimeRate: number;
    efficiency: number;
  };
  notifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    read: boolean;
    createdAt: Date;
  }>;
}

/**
 * Get employee portal dashboard
 */
export async function getEmployeeDashboard(
  employeeId: string
): Promise<EmployeePortalDashboard> {
  portalLogger.debug('Getting employee dashboard', { employeeId });

  const employee = await prisma.user.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!employee) {
    throw new Error(`Employee ${employeeId} not found`);
  }

  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  // Get today's schedule
  const todaySchedule = await getEmployeeScheduleFromService(
    employeeId,
    new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59)
  );

  // Get current time card
  const currentTimeCard = await prisma.timeCard.findFirst({
    where: {
      userId: employeeId,
      clockOutAt: null,
    },
    include: {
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

  // Get this week's schedule
  const weekSchedule = await getEmployeeScheduleFromService(employeeId, startOfWeek, today);
  const weekScheduledHours = weekSchedule.reduce((sum, day) => sum + day.totalHours, 0);

  // Get this week's time entries
  const weekTimeEntries = await getTimeEntries(employeeId, {
    startDate: startOfWeek,
    endDate: today,
  });
  const weekWorkedHours = weekTimeEntries.reduce((sum, entry) => sum + entry.hours, 0);

  // Get this month's schedule
  const monthSchedule = await getEmployeeScheduleFromService(employeeId, startOfMonth, endOfMonth);
  const monthScheduledHours = monthSchedule.reduce((sum, day) => sum + day.totalHours, 0);

  // Get this month's time entries
  const monthTimeEntries = await getTimeEntries(employeeId, {
    startDate: startOfMonth,
    endDate: endOfMonth,
  });
  const monthWorkedHours = monthTimeEntries.reduce((sum, entry) => sum + entry.hours, 0);
  const monthEarnings = monthTimeEntries.reduce((sum, entry) => sum + (entry.totalPay || 0), 0);

  // Get upcoming jobs (next 7 days)
  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 7);

  const upcomingJobs = await prisma.jobAssignment.findMany({
    where: {
      userId: employeeId,
      job: {
        scheduledFor: {
          gte: today,
          lte: nextWeek,
        },
      },
    },
    include: {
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
      job: {
        scheduledFor: 'asc',
      },
    },
    take: 10,
  });

  // Get upcoming time off (next 30 days)
  // Note: This would query TimeOffRequest model
  const upcomingTimeOff: Array<{
    id: string;
    startDate: Date;
    endDate: Date;
    type: string;
    status: string;
  }> = [];

  // Get performance metrics (last 30 days)
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const performance = await calculateEmployeePerformance(
    employeeId,
    thirtyDaysAgo,
    today
  );

  // Get recent notifications
  const notifications = await prisma.notification.findMany({
    where: {
      userId: employeeId,
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: 10,
    select: {
      id: true,
      type: true,
      title: true,
      message: true,
      read: true,
      createdAt: true,
    },
  });

  // Count jobs this week/month
  const weekJobs = new Set(weekTimeEntries.map(e => e.jobId).filter(Boolean)).size;
  const monthJobs = new Set(monthTimeEntries.map(e => e.jobId).filter(Boolean)).size;

  const dashboard: EmployeePortalDashboard = {
    employeeId,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    today: {
      schedule: todaySchedule[0]?.shifts || [],
      isClockedIn: !!currentTimeCard,
      currentTimeCard: currentTimeCard
        ? {
            id: currentTimeCard.id,
            clockInAt: currentTimeCard.clockInAt,
            jobId: currentTimeCard.jobId || undefined,
            jobNumber: currentTimeCard.job?.jobNumber || undefined,
            breakMinutes: currentTimeCard.breakMinutes,
          }
        : undefined,
    },
    thisWeek: {
      scheduledHours: weekScheduledHours,
      workedHours: weekWorkedHours,
      jobs: weekJobs,
    },
    thisMonth: {
      scheduledHours: monthScheduledHours,
      workedHours: monthWorkedHours,
      jobs: monthJobs,
      earnings: monthEarnings > 0 ? monthEarnings : undefined,
    },
    upcoming: {
      jobs: upcomingJobs.map((assignment: any) => ({
        id: assignment.job.id,
        jobNumber: assignment.job.jobNumber || undefined,
        customerName: assignment.job.customer.name,
        scheduledFor: assignment.job.scheduledFor!,
        scheduledDuration: assignment.job.scheduledDuration || 120,
        address: `${assignment.job.jobSiteAddressLine1}, ${assignment.job.city}, ${assignment.job.state}`,
      })),
      timeOff: upcomingTimeOff,
    },
    performance: {
      jobsCompleted: performance?.jobs.completed || 0,
      onTimeRate: performance?.jobs.onTimeCompletionRate || 0,
      efficiency: performance?.efficiency.revenuePerHour || 0,
    },
    notifications: notifications.map((n: any) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      read: n.read,
      createdAt: n.createdAt,
    })),
  };

  portalLogger.info('Employee dashboard generated', {
    employeeId,
    scheduledHours: monthScheduledHours,
    workedHours: monthWorkedHours,
  });

  return dashboard;
}

/**
 * Get employee's time cards
 */
export async function getEmployeeTimeCards(
  employeeId: string,
  options?: {
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }
) {
  return getTimeEntries(employeeId, options);
}

/**
 * Get employee's schedule (wrapper for consistency)
 */
export async function getEmployeeSchedule(
  employeeId: string,
  startDate: Date,
  endDate: Date
) {
  return getEmployeeScheduleFromService(employeeId, startDate, endDate);
}

/**
 * Get employee's performance summary
 */
export async function getEmployeePerformance(
  employeeId: string,
  startDate: Date,
  endDate: Date
) {
  return calculateEmployeePerformance(employeeId, startDate, endDate);
}

/**
 * Get employee's assigned jobs
 */
export async function getEmployeeJobs(
  employeeId: string,
  options?: {
    status?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }
) {
  portalLogger.debug('Getting employee jobs', { employeeId, options });

  const where: any = {
    userId: employeeId,
  };

  if (options?.status) {
    where.job = {
      status: options.status,
    };
  }

  if (options?.startDate || options?.endDate) {
    where.job = {
      ...where.job,
      scheduledFor: {},
    };
    if (options.startDate) {
      where.job.scheduledFor.gte = options.startDate;
    }
    if (options.endDate) {
      where.job.scheduledFor.lte = options.endDate;
    }
  }

  const assignments = await prisma.jobAssignment.findMany({
    where,
    include: {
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
      job: {
        scheduledFor: 'desc',
      },
    },
    take: options?.limit || 50,
  });

  return assignments.map((a: any) => ({
    id: a.job.id,
    jobNumber: a.job.jobNumber || undefined,
    customerName: a.job.customer.name,
    status: a.job.status,
    scheduledFor: a.job.scheduledFor || undefined,
    scheduledDuration: a.job.scheduledDuration || undefined,
    address: `${a.job.jobSiteAddressLine1}, ${a.job.city}, ${a.job.state}`,
    assignedAt: a.assignedAt,
  }));
}

/**
 * Mark notification as read
 */
export async function markNotificationAsRead(
  employeeId: string,
  notificationId: string
): Promise<void> {
  portalLogger.debug('Marking notification as read', { employeeId, notificationId });

  await prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId: employeeId,
    },
    data: {
      read: true,
      readAt: new Date(),
    },
  });

  portalLogger.info('Notification marked as read', { employeeId, notificationId });
}

/**
 * Mark all notifications as read
 */
export async function markAllNotificationsAsRead(employeeId: string): Promise<void> {
  portalLogger.debug('Marking all notifications as read', { employeeId });

  await prisma.notification.updateMany({
    where: {
      userId: employeeId,
      read: false,
    },
    data: {
      read: true,
      readAt: new Date(),
    },
  });

  portalLogger.info('All notifications marked as read', { employeeId });
}

