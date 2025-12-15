/**
 * Scheduling Service
 * 
 * Handles job scheduling, calendar sync, and conflict detection
 */

import prisma from '../lib/prisma';
import { google } from 'googleapis';
import { getCalendarClient, getPrimaryCalendarId } from './googleService';
import { env } from '../config/env';

export interface ConflictCheck {
  hasConflict: boolean;
  conflicts: Array<{
    jobId: string;
    jobNumber: string | null;
    scheduledFor: Date;
    conflictType: 'overlap' | 'too_close';
  }>;
}

export interface ScheduleOptions {
  scheduledFor: Date;
  duration?: number; // Duration in minutes
  estimatedTravelTime?: number; // Travel time in minutes
  syncToCalendar?: boolean;
  calendarId?: string; // Google Calendar ID
}

/**
 * Check for scheduling conflicts
 */
export async function checkSchedulingConflicts(
  jobId: string,
  scheduledFor: Date,
  duration: number = 120, // Default 2 hours
  bufferMinutes: number = 30 // Buffer between jobs
): Promise<ConflictCheck> {
  const startTime = new Date(scheduledFor);
  const endTime = new Date(startTime.getTime() + duration * 60 * 1000);
  const bufferStart = new Date(startTime.getTime() - bufferMinutes * 60 * 1000);
  const bufferEnd = new Date(endTime.getTime() + bufferMinutes * 60 * 1000);

  // Find jobs that overlap or are too close
  const conflictingJobs = await prisma.job.findMany({
    where: {
      id: { not: jobId }, // Exclude current job
      status: {
        in: ['scheduled', 'working'], // Only check active jobs
      },
      scheduledFor: {
        not: null,
      },
    },
    select: {
      id: true,
      jobNumber: true,
      scheduledFor: true,
      scheduledDuration: true,
    },
  });

  const conflicts: ConflictCheck['conflicts'] = [];

  for (const job of conflictingJobs) {
    if (!job.scheduledFor) continue;

    const jobStart = new Date(job.scheduledFor);
    const jobDuration = job.scheduledDuration || 120; // Default 2 hours
    const jobEnd = new Date(jobStart.getTime() + jobDuration * 60 * 1000);

    // Check for overlap
    if (
      (jobStart >= startTime && jobStart < endTime) ||
      (jobEnd > startTime && jobEnd <= endTime) ||
      (jobStart <= startTime && jobEnd >= endTime)
    ) {
      conflicts.push({
        jobId: job.id,
        jobNumber: job.jobNumber,
        scheduledFor: jobStart,
        conflictType: 'overlap',
      });
    }
    // Check if too close (within buffer)
    else if (
      (jobStart >= bufferStart && jobStart < startTime) ||
      (jobEnd > endTime && jobEnd <= bufferEnd)
    ) {
      conflicts.push({
        jobId: job.id,
        jobNumber: job.jobNumber,
        scheduledFor: jobStart,
        conflictType: 'too_close',
      });
    }
  }

  return {
    hasConflict: conflicts.length > 0,
    conflicts,
  };
}

/**
 * Estimate travel time between two addresses (simple implementation)
 * In production, this would use Google Maps API or similar
 */
export async function estimateTravelTime(
  fromAddress: string,
  toAddress: string
): Promise<number> {
  // TODO: Integrate with Google Maps Distance Matrix API
  // For now, return a default estimate based on distance
  // This is a placeholder - in production, use actual mapping service
  
  // Simple heuristic: assume 30 minutes for now
  // In production, this would call Google Maps API
  return 30; // minutes
}

/**
 * Create or update Google Calendar event
 * If accessToken is provided, uses it. Otherwise, uses stored credentials from env.
 */
export async function syncJobToGoogleCalendar(
  jobId: string,
  calendarId?: string,
  accessToken?: string
): Promise<{ eventId: string; htmlLink: string }> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      customer: true,
    },
  });

  if (!job || !job.scheduledFor) {
    throw new Error('Job not found or not scheduled');
  }

  let calendar: any;
  let targetCalendarId: string;

  if (accessToken) {
    // Use provided access token
    const oauth2Client = new google.auth.OAuth2();
    oauth2Client.setCredentials({ access_token: accessToken });
    calendar = google.calendar({ version: 'v3', auth: oauth2Client });
    targetCalendarId = calendarId || 'primary';
  } else {
    // Use stored credentials from environment
    if (!env.googleRefreshToken) {
      throw new Error('Google OAuth not configured. Please set up Google credentials first.');
    }
    calendar = await getCalendarClient();
    targetCalendarId = calendarId || env.googleCalendarId || await getPrimaryCalendarId();
  }

  const startTime = new Date(job.scheduledFor);
  const duration = job.scheduledDuration || 120; // Default 2 hours
  const endTime = new Date(startTime.getTime() + duration * 60 * 1000);

  const event = {
    summary: `Job ${job.jobNumber || jobId}: ${job.customer.name}`,
    description: `Job Site: ${job.jobSiteAddressLine1}, ${job.city}, ${job.state}\nContact: ${job.contactName || 'N/A'} - ${job.contactPhone || 'N/A'}\n${job.notes || ''}`,
    start: {
      dateTime: startTime.toISOString(),
      timeZone: 'America/New_York', // TODO: Make configurable
    },
    end: {
      dateTime: endTime.toISOString(),
      timeZone: 'America/New_York',
    },
    location: `${job.jobSiteAddressLine1}, ${job.city}, ${job.state} ${job.postalCode}`,
  };

  let eventId = job.calendarEventId;

  if (eventId) {
    // Update existing event
    const updated = await calendar.events.update({
      calendarId: targetCalendarId,
      eventId,
      requestBody: event,
    });

    return {
      eventId: updated.data.id || eventId,
      htmlLink: updated.data.htmlLink || '',
    };
  } else {
    // Create new event
    const created = await calendar.events.insert({
      calendarId: targetCalendarId,
      requestBody: event,
    });

    // Update job with calendar event ID
    await prisma.job.update({
      where: { id: jobId },
      data: {
        calendarEventId: created.data.id || null,
        calendarSyncStatus: 'synced',
      },
    });

    return {
      eventId: created.data.id || '',
      htmlLink: created.data.htmlLink || '',
    };
  }
}

/**
 * Delete Google Calendar event
 * If accessToken is provided, uses it. Otherwise, uses stored credentials from env.
 */
export async function deleteJobFromGoogleCalendar(
  jobId: string,
  calendarId?: string,
  accessToken?: string
): Promise<void> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
  });

  if (!job || !job.calendarEventId) {
    return; // No event to delete
  }

  let calendar: any;
  let targetCalendarId: string;

  if (accessToken) {
    // Use provided access token
    const oauth2Client = new google.auth.OAuth2();
    oauth2Client.setCredentials({ access_token: accessToken });
    calendar = google.calendar({ version: 'v3', auth: oauth2Client });
    targetCalendarId = calendarId || 'primary';
  } else {
    // Use stored credentials from environment
    if (!env.googleRefreshToken) {
      throw new Error('Google OAuth not configured. Please set up Google credentials first.');
    }
    calendar = await getCalendarClient();
    targetCalendarId = calendarId || env.googleCalendarId || await getPrimaryCalendarId();
  }

  try {
    await calendar.events.delete({
      calendarId: targetCalendarId,
      eventId: job.calendarEventId,
    });

    // Update job to remove calendar event reference
    await prisma.job.update({
      where: { id: jobId },
      data: {
        calendarEventId: null,
        calendarSyncStatus: null,
      },
    });
  } catch (error: any) {
    // If event doesn't exist, just update the job
    if (error.code === 404) {
      await prisma.job.update({
        where: { id: jobId },
        data: {
          calendarEventId: null,
          calendarSyncStatus: null,
        },
      });
    } else {
      throw error;
    }
  }
}

/**
 * Get upcoming scheduled jobs
 */
export async function getUpcomingScheduledJobs(
  startDate?: Date,
  endDate?: Date
): Promise<any[]> {
  const start = startDate || new Date();
  const end = endDate || (() => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date;
  })();

  // Get all scheduled jobs from database (source of truth)
  const jobs = await prisma.job.findMany({
    where: {
      status: {
        in: ['scheduled', 'working'],
      },
      scheduledFor: {
        gte: start,
        lte: end,
      },
    },
    select: {
      id: true,
      jobNumber: true,
      customerId: true,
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
      calendarEventId: true,
      calendarSyncStatus: true,
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
          primaryEmail: true,
        },
      },
    },
    orderBy: {
      scheduledFor: 'asc',
    },
  });

  return jobs;
}


