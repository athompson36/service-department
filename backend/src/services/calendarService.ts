/**
 * Calendar Service
 * Self-hosted calendar and scheduling system
 * All data stored in database - no external dependencies
 */

import prisma from '../lib/prisma';

export interface CalendarEvent {
  id: string;
  jobId: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  location?: string;
  status: 'scheduled' | 'working' | 'complete' | 'cancelled';
  jobNumber?: string;
  customerName?: string;
  contactPhone?: string;
  duration?: number; // minutes
  travelTime?: number; // minutes
}

export interface CalendarView {
  date: Date;
  events: CalendarEvent[];
}

export interface CalendarDay {
  date: Date;
  events: CalendarEvent[];
  totalJobs: number;
  totalDuration: number; // minutes
}

export interface CalendarWeek {
  startDate: Date;
  endDate: Date;
  days: CalendarDay[];
  totalJobs: number;
}

export interface CalendarMonth {
  year: number;
  month: number; // 0-11
  weeks: CalendarWeek[];
  totalJobs: number;
}

/**
 * Get calendar events for a date range
 */
export async function getCalendarEvents(
  startDate: Date,
  endDate: Date,
  options?: {
    status?: string[];
    includeCancelled?: boolean;
  }
): Promise<CalendarEvent[]> {
  const statusFilter = options?.status || ['scheduled', 'working'];
  
  const jobs = await prisma.job.findMany({
    where: {
      scheduledFor: {
        gte: startDate,
        lte: endDate,
      },
      status: {
        in: options?.includeCancelled ? [...statusFilter, 'cancelled'] : statusFilter,
      },
    },
    select: {
      id: true,
      jobNumber: true,
      status: true,
      scheduledFor: true,
      scheduledDuration: true,
      estimatedTravelTime: true,
      jobSiteAddressLine1: true,
      jobSiteAddressLine2: true,
      city: true,
      state: true,
      postalCode: true,
      contactName: true,
      contactPhone: true,
      notes: true,
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
        },
      },
    },
    orderBy: {
      scheduledFor: 'asc',
    },
  });

  return jobs
    .filter((job: any) => job.scheduledFor !== null)
    .map((job: any) => {
      const startTime = new Date(job.scheduledFor!);
      const duration = job.scheduledDuration || 120; // Default 2 hours
      const endTime = new Date(startTime.getTime() + duration * 60 * 1000);

      return {
        id: job.id,
        jobId: job.id,
        title: `Job ${job.jobNumber || job.id.substring(0, 8)}: ${job.customer.name}`,
        description: job.notes || undefined,
        startTime,
        endTime,
        location: `${job.jobSiteAddressLine1}${job.jobSiteAddressLine2 ? ', ' + job.jobSiteAddressLine2 : ''}, ${job.city}, ${job.state} ${job.postalCode}`,
        status: job.status as 'scheduled' | 'working' | 'complete' | 'cancelled',
        jobNumber: job.jobNumber || undefined,
        customerName: job.customer.name,
        contactPhone: job.contactPhone || job.customer.phone || undefined,
        duration,
        travelTime: job.estimatedTravelTime || undefined,
      };
    });
}

/**
 * Get calendar view for a specific day
 */
export async function getCalendarDay(date: Date): Promise<CalendarDay> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const events = await getCalendarEvents(startOfDay, endOfDay);
  
  const totalDuration = events.reduce((sum, event) => sum + (event.duration || 0), 0);

  return {
    date,
    events,
    totalJobs: events.length,
    totalDuration,
  };
}

/**
 * Get calendar view for a week
 */
export async function getCalendarWeek(startDate: Date): Promise<CalendarWeek> {
  const weekStart = new Date(startDate);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start of week (Sunday)
  weekStart.setHours(0, 0, 0, 0);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  const events = await getCalendarEvents(weekStart, weekEnd);

  // Group events by day
  const days: CalendarDay[] = [];
  for (let i = 0; i < 7; i++) {
    const dayDate = new Date(weekStart);
    dayDate.setDate(dayDate.getDate() + i);
    
    const dayEvents = events.filter(event => {
      const eventDate = new Date(event.startTime);
      return eventDate.toDateString() === dayDate.toDateString();
    });

    const totalDuration = dayEvents.reduce((sum, event) => sum + (event.duration || 0), 0);

    days.push({
      date: dayDate,
      events: dayEvents,
      totalJobs: dayEvents.length,
      totalDuration,
    });
  }

  const totalJobs = events.length;

  return {
    startDate: weekStart,
    endDate: weekEnd,
    days,
    totalJobs,
  };
}

/**
 * Get calendar view for a month
 */
export async function getCalendarMonth(year: number, month: number): Promise<CalendarMonth> {
  const monthStart = new Date(year, month, 1);
  monthStart.setHours(0, 0, 0, 0);

  const monthEnd = new Date(year, month + 1, 0);
  monthEnd.setHours(23, 59, 59, 999);

  // Get week start (Sunday of first week containing month start)
  const firstWeekStart = new Date(monthStart);
  firstWeekStart.setDate(firstWeekStart.getDate() - firstWeekStart.getDay());

  const events = await getCalendarEvents(monthStart, monthEnd);

  // Build weeks
  const weeks: CalendarWeek[] = [];
  let currentWeekStart = new Date(firstWeekStart);

  while (currentWeekStart <= monthEnd) {
    const week = await getCalendarWeek(currentWeekStart);
    // Only include weeks that have days in the target month
    if (week.days.some(day => day.date.getMonth() === month)) {
      weeks.push(week);
    }
    currentWeekStart.setDate(currentWeekStart.getDate() + 7);
  }

  const totalJobs = events.length;

  return {
    year,
    month,
    weeks,
    totalJobs,
  };
}

/**
 * Get available time slots for a date
 */
export async function getAvailableTimeSlots(
  date: Date,
  duration: number = 120, // minutes
  bufferMinutes: number = 30
): Promise<Array<{ start: Date; end: Date; available: boolean }>> {
  const startOfDay = new Date(date);
  startOfDay.setHours(8, 0, 0, 0); // Start at 8 AM

  const endOfDay = new Date(date);
  endOfDay.setHours(17, 0, 0, 0); // End at 5 PM

  // Get all scheduled jobs for this day
  const dayEvents = await getCalendarDay(date);

  // Generate time slots (every 30 minutes)
  const slots: Array<{ start: Date; end: Date; available: boolean }> = [];
  const slotInterval = 30; // minutes

  for (let time = startOfDay.getTime(); time < endOfDay.getTime(); time += slotInterval * 60 * 1000) {
    const slotStart = new Date(time);
    const slotEnd = new Date(time + duration * 60 * 1000);

    // Check if this slot conflicts with any existing events
    const hasConflict = dayEvents.events.some(event => {
      const eventStart = new Date(event.startTime);
      const eventEnd = new Date(event.endTime);
      const eventBufferStart = new Date(eventStart.getTime() - bufferMinutes * 60 * 1000);
      const eventBufferEnd = new Date(eventEnd.getTime() + bufferMinutes * 60 * 1000);

      // Check for overlap
      return (
        (slotStart >= eventBufferStart && slotStart < eventBufferEnd) ||
        (slotEnd > eventBufferStart && slotEnd <= eventBufferEnd) ||
        (slotStart <= eventBufferStart && slotEnd >= eventBufferEnd)
      );
    });

    slots.push({
      start: slotStart,
      end: slotEnd,
      available: !hasConflict,
    });
  }

  return slots;
}

/**
 * Get calendar statistics
 */
export async function getCalendarStats(
  startDate: Date,
  endDate: Date
): Promise<{
  totalJobs: number;
  totalHours: number;
  jobsByStatus: Record<string, number>;
  jobsByDay: Array<{ date: string; count: number }>;
}> {
  const events = await getCalendarEvents(startDate, endDate, { includeCancelled: true });

  const totalHours = events.reduce((sum, event) => {
    return sum + ((event.duration || 0) / 60);
  }, 0);

  const jobsByStatus: Record<string, number> = {};
  events.forEach(event => {
    jobsByStatus[event.status] = (jobsByStatus[event.status] || 0) + 1;
  });

  // Group by day
  const jobsByDayMap: Record<string, number> = {};
  events.forEach(event => {
    const dateKey = event.startTime.toISOString().split('T')[0];
    jobsByDayMap[dateKey] = (jobsByDayMap[dateKey] || 0) + 1;
  });

  const jobsByDay = Object.entries(jobsByDayMap)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    totalJobs: events.length,
    totalHours,
    jobsByStatus,
    jobsByDay,
  };
}

