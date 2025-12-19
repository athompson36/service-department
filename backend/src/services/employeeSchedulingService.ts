/**
 * Employee Scheduling Service
 * Manages employee schedules, availability, and shift assignments
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const schedulingLogger = logger.withContext('EmployeeSchedulingService');

export interface EmployeeSchedule {
  employeeId: string;
  employeeName: string;
  date: Date;
  shifts: Array<{
    start: Date;
    end: Date;
    jobId?: string;
    jobNumber?: string;
    customerName?: string;
    type: 'scheduled' | 'available' | 'time-off' | 'break';
    notes?: string;
  }>;
  totalHours: number;
  isAvailable: boolean;
}

export interface TimeOffRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  startDate: Date;
  endDate: Date;
  type: 'vacation' | 'sick' | 'personal' | 'holiday' | 'other';
  status: 'pending' | 'approved' | 'rejected';
  notes?: string;
  requestedAt: Date;
  reviewedBy?: string;
  reviewedAt?: Date;
}

/**
 * Get employee schedule for a date range
 */
export async function getEmployeeSchedule(
  employeeId: string,
  startDate: Date,
  endDate: Date
): Promise<EmployeeSchedule[]> {
  schedulingLogger.debug('Getting employee schedule', { employeeId, startDate, endDate });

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

  // Get job assignments for the date range
  const jobAssignments = await prisma.jobAssignment.findMany({
    where: {
      userId: employeeId,
      job: {
        scheduledFor: {
          gte: startDate,
          lte: endDate,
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
  });

  // Get time cards for the date range
  const timeCards = await prisma.timeCard.findMany({
    where: {
      userId: employeeId,
      clockInAt: {
        gte: startDate,
        lte: endDate,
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
  });

  // Group by date
  const schedulesByDate = new Map<string, EmployeeSchedule>();

  // Process job assignments
  for (const assignment of jobAssignments) {
    if (!assignment.job.scheduledFor) continue;

    const date = assignment.job.scheduledFor.toISOString().split('T')[0];
    const schedule = schedulesByDate.get(date) || {
      employeeId,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      date: new Date(date),
      shifts: [],
      totalHours: 0,
      isAvailable: false,
    };

    const duration = assignment.job.scheduledDuration || 120; // Default 2 hours
    const start = assignment.job.scheduledFor;
    const end = new Date(start.getTime() + duration * 60 * 1000);

    schedule.shifts.push({
      start,
      end,
      jobId: assignment.job.id,
      jobNumber: assignment.job.jobNumber || undefined,
      customerName: assignment.job.customer.name,
      type: 'scheduled',
    });

    schedule.totalHours += duration / 60;
    schedule.isAvailable = false;
    schedulesByDate.set(date, schedule);
  }

  // Process time cards (actual worked time)
  for (const timeCard of timeCards) {
    const date = timeCard.clockInAt.toISOString().split('T')[0];
    const schedule = schedulesByDate.get(date) || {
      employeeId,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      date: new Date(date),
      shifts: [],
      totalHours: 0,
      isAvailable: true,
    };

    const end = timeCard.clockOutAt || new Date();
    const minutes = timeCard.totalMinutes || 
      Math.round((end.getTime() - timeCard.clockInAt.getTime()) / (1000 * 60)) - (timeCard.breakMinutes || 0);

    schedule.shifts.push({
      start: timeCard.clockInAt,
      end,
      jobId: timeCard.jobId || undefined,
      jobNumber: timeCard.job?.jobNumber || undefined,
      customerName: timeCard.job?.customer?.name || undefined,
      type: 'scheduled',
      notes: timeCard.notes || undefined,
    });

    schedule.totalHours += minutes / 60;
    schedulesByDate.set(date, schedule);
  }

  // Fill in dates with no activity
  const allDates: Date[] = [];
  for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    allDates.push(new Date(d));
  }

  for (const date of allDates) {
    const dateStr = date.toISOString().split('T')[0];
    if (!schedulesByDate.has(dateStr)) {
      schedulesByDate.set(dateStr, {
        employeeId,
        employeeName: `${employee.firstName} ${employee.lastName}`,
        date: new Date(date),
        shifts: [],
        totalHours: 0,
        isAvailable: true,
      });
    }
  }

  return Array.from(schedulesByDate.values()).sort((a, b) => 
    a.date.getTime() - b.date.getTime()
  );
}

/**
 * Get all employees' schedules for a date range
 */
export async function getAllEmployeesSchedules(
  startDate: Date,
  endDate: Date,
  options?: {
    employeeIds?: string[];
    includeAvailable?: boolean;
  }
): Promise<EmployeeSchedule[]> {
  schedulingLogger.debug('Getting all employees schedules', { startDate, endDate, options });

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

  const allSchedules: EmployeeSchedule[] = [];

  for (const employee of employees) {
    const schedules = await getEmployeeSchedule(employee.id, startDate, endDate);
    
    if (options?.includeAvailable || schedules.some(s => !s.isAvailable)) {
      allSchedules.push(...schedules);
    }
  }

  return allSchedules;
}

/**
 * Get available employees for a time slot
 */
export async function getAvailableEmployees(
  startTime: Date,
  duration: number, // minutes
  options?: {
    excludeEmployeeIds?: string[];
    requiredSkills?: string[];
  }
): Promise<Array<{
  employeeId: string;
  employeeName: string;
  available: boolean;
  reason?: string;
}>> {
  schedulingLogger.debug('Getting available employees', { startTime, duration });

  const endTime = new Date(startTime.getTime() + duration * 60 * 1000);

  const where: any = {
    role: { in: ['employee', 'admin'] },
    isActive: true,
  };

  if (options?.excludeEmployeeIds && options.excludeEmployeeIds.length > 0) {
    where.id = { notIn: options.excludeEmployeeIds };
  }

  const employees = await prisma.user.findMany({
    where,
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  });

  const availability: Array<{
    employeeId: string;
    employeeName: string;
    available: boolean;
    reason?: string;
  }> = [];

  for (const employee of employees) {
    // Check for conflicting job assignments
    const conflicts = await prisma.jobAssignment.findMany({
      where: {
        userId: employee.id,
        job: {
          scheduledFor: {
            lte: endTime,
          },
          scheduledDuration: {
            not: null,
          },
        },
      },
      include: {
        job: {
          select: {
            scheduledFor: true,
            scheduledDuration: true,
          },
        },
      },
    });

    let hasConflict = false;
    let conflictReason: string | undefined;

    for (const assignment of conflicts) {
      if (!assignment.job.scheduledFor || !assignment.job.scheduledDuration) continue;

      const jobStart = assignment.job.scheduledFor;
      const jobEnd = new Date(jobStart.getTime() + assignment.job.scheduledDuration * 60 * 1000);

      // Check for overlap
      if (startTime < jobEnd && endTime > jobStart) {
        hasConflict = true;
        conflictReason = `Scheduled for job at ${jobStart.toLocaleString()}`;
        break;
      }
    }

    // Check for active time cards (clocked in)
    if (!hasConflict) {
      const activeTimeCard = await prisma.timeCard.findFirst({
        where: {
          userId: employee.id,
          clockOutAt: null,
        },
      });

      if (activeTimeCard) {
        hasConflict = true;
        conflictReason = 'Currently clocked in';
      }
    }

    availability.push({
      employeeId: employee.id,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      available: !hasConflict,
      reason: conflictReason,
    });
  }

  return availability;
}

/**
 * Request time off
 */
export async function requestTimeOff(
  employeeId: string,
  data: {
    startDate: Date;
    endDate: Date;
    type: TimeOffRequest['type'];
    notes?: string;
  }
): Promise<TimeOffRequest> {
  schedulingLogger.debug('Requesting time off', { employeeId, data });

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

  // Note: This would create a record in a TimeOffRequest model
  // For now, return the structure that would be created
  const request: TimeOffRequest = {
    id: 'temp-id', // Would be generated by Prisma
    employeeId,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    startDate: data.startDate,
    endDate: data.endDate,
    type: data.type,
    status: 'pending',
    notes: data.notes,
    requestedAt: new Date(),
  };

  schedulingLogger.info('Time off requested', {
    employeeId,
    startDate: data.startDate,
    endDate: data.endDate,
    type: data.type,
  });

  return request;
}

/**
 * Get time off requests
 */
export async function getTimeOffRequests(options?: {
  employeeId?: string;
  status?: TimeOffRequest['status'];
  startDate?: Date;
  endDate?: Date;
}): Promise<TimeOffRequest[]> {
  schedulingLogger.debug('Getting time off requests', { options });

  // Note: This would query the TimeOffRequest model
  // For now, return empty array as placeholder
  return [];
}

