/**
 * Calendar Sync Service
 * Handles two-way sync, conflict resolution, and time zone handling
 */

import * as calendarService from './calendarService';
import * as googleService from './googleService';
import { syncJobToGoogleCalendar } from './schedulingService';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { callServiceWithDegradation } from '../utils/gracefulDegradation';

const log = logger.withContext('CalendarSync');

export interface SyncConflict {
  localEvent: {
    id: string;
    title: string;
    start: Date;
    end: Date;
    updatedAt: Date;
  };
  remoteEvent: {
    id: string;
    title: string;
    start: Date;
    end: Date;
    updatedAt: Date;
  };
  resolution?: 'local' | 'remote' | 'merge';
}

/**
 * Two-way sync: Sync local events to Google Calendar and vice versa
 */
export async function syncCalendarTwoWay(
  startDate: Date,
  endDate: Date
): Promise<{
  localToRemote: number;
  remoteToLocal: number;
  conflicts: SyncConflict[];
}> {
  log.info('Starting two-way calendar sync', { startDate, endDate });

  let localToRemote = 0;
  let remoteToLocal = 0;
  const conflicts: SyncConflict[] = [];

  try {
    // 1. Get local events (from our database)
    // Note: Jobs are stored with scheduledFor, not jobAssignments
    const localEvents = await prisma.job.findMany({
      where: {
        scheduledFor: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        customer: true,
      },
    });

    // 2. Get remote events (from Google Calendar)
    // Note: This requires getCalendarEvents method in googleService
    // For now, using placeholder - implement when Google Calendar API is available
    const remoteEvents: Array<{
      id: string;
      summary?: string;
      start: { dateTime?: string; date?: string };
      end: { dateTime?: string; date?: string };
      updated: string;
    }> = [];
    
    // TODO: Implement googleService.getCalendarEvents()
    // const remoteEvents = await callServiceWithDegradation(
    //   async () => {
    //     return await googleService.getCalendarEvents(startDate, endDate);
    //   },
    //   'Google Calendar Sync',
    //   { maxRetries: 3 }
    // );

    // 3. Sync local to remote
    for (const localEvent of localEvents) {
      try {
        // Sync job to Google Calendar
        await syncJobToGoogleCalendar(localEvent.jobId);
        localToRemote++;
      } catch (error: any) {
        log.error('Failed to sync local event to remote', error instanceof Error ? error : new Error(String(error)));
      }
    }

    // 4. Sync remote to local (create job assignments from calendar events)
    for (const remoteEvent of remoteEvents) {
      try {
        // Check if event already exists
        const existing = await prisma.jobAssignment.findFirst({
          where: {
            googleCalendarEventId: remoteEvent.id,
          },
        });

        if (existing) {
          // Check for conflicts
          if (existing.updatedAt < new Date(remoteEvent.updated)) {
            conflicts.push({
              localEvent: {
                id: existing.id,
                title: `Job ${existing.job.jobNumber || existing.jobId}`,
                start: existing.scheduledStart,
                end: existing.scheduledEnd || existing.scheduledStart,
                updatedAt: existing.updatedAt,
              },
              remoteEvent: {
                id: remoteEvent.id,
                title: remoteEvent.summary || '',
                start: new Date((remoteEvent.start as any)?.dateTime || (remoteEvent.start as any)?.date || new Date()),
                end: new Date((remoteEvent.end as any)?.dateTime || (remoteEvent.end as any)?.date || new Date()),
                updatedAt: new Date(remoteEvent.updated),
              },
            });
          }
          continue;
        }

        // Create new job assignment from calendar event
        // This would require parsing the event title/description to find job
        // For now, just log it
        log.debug('New remote event found', { eventId: remoteEvent.id });
        remoteToLocal++;
      } catch (error: any) {
        log.error('Failed to sync remote event to local', error instanceof Error ? error : new Error(String(error)));
      }
    }

    return { localToRemote, remoteToLocal, conflicts };
  } catch (error: any) {
    log.error('Two-way sync failed', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Resolve sync conflicts
 */
export async function resolveSyncConflicts(
  conflicts: SyncConflict[],
  resolution: 'local' | 'remote' | 'merge'
): Promise<{
  resolved: number;
  errors: number;
}> {
  log.info('Resolving sync conflicts', { count: conflicts.length, resolution });

  let resolved = 0;
  let errors = 0;

  for (const conflict of conflicts) {
    try {
      if (resolution === 'local') {
        // Keep local version, update remote
        // Find the job and sync to Google Calendar
        const job = await prisma.job.findUnique({
          where: { id: conflict.localEvent.id },
        });
        if (job) {
          await syncJobToGoogleCalendar(job.id);
        }
      } else if (resolution === 'remote') {
        // Keep remote version, update local
        const duration = Math.round((conflict.remoteEvent.end.getTime() - conflict.remoteEvent.start.getTime()) / 60000);
        await prisma.job.update({
          where: { id: conflict.localEvent.id },
          data: {
            scheduledFor: conflict.remoteEvent.start,
            scheduledDuration: duration,
          },
        });
      } else if (resolution === 'merge') {
        // Merge: use most recent update
        const useRemote = conflict.remoteEvent.updatedAt > conflict.localEvent.updatedAt;
        if (useRemote) {
          const duration = Math.round((conflict.remoteEvent.end.getTime() - conflict.remoteEvent.start.getTime()) / 60000);
          await prisma.job.update({
            where: { id: conflict.localEvent.id },
            data: {
              scheduledFor: conflict.remoteEvent.start,
              scheduledDuration: duration,
            },
          });
        } else {
          // Update remote with local version
          const job = await prisma.job.findUnique({
            where: { id: conflict.localEvent.id },
          });
          if (job) {
            await syncJobToGoogleCalendar(job.id);
          }
        }
      }

      resolved++;
    } catch (error: any) {
      errors++;
      log.error('Failed to resolve conflict', error instanceof Error ? error : new Error(String(error)));
    }
  }

  return { resolved, errors };
}

/**
 * Handle time zone conversions
 */
export function convertToTimezone(
  date: Date,
  timezone: string
): Date {
  // Convert date to specified timezone
  // This is a simplified version - in production, use a library like date-fns-tz
  const utc = date.getTime() + date.getTimezoneOffset() * 60000;
  const targetTime = new Date(utc + getTimezoneOffset(timezone) * 60000);
  return targetTime;
}

/**
 * Get timezone offset in minutes
 */
function getTimezoneOffset(timezone: string): number {
  // Simplified - in production, use Intl.DateTimeFormat or a timezone library
  const offsets: Record<string, number> = {
    'America/New_York': -5 * 60,
    'America/Chicago': -6 * 60,
    'America/Denver': -7 * 60,
    'America/Los_Angeles': -8 * 60,
    'UTC': 0,
  };

  return offsets[timezone] || 0;
}

/**
 * Sync with time zone handling
 */
export async function syncWithTimezone(
  startDate: Date,
  endDate: Date,
  timezone: string = 'America/New_York'
): Promise<void> {
  log.info('Syncing calendar with timezone', { timezone });

  // Convert dates to target timezone
  const localStart = convertToTimezone(startDate, timezone);
  const localEnd = convertToTimezone(endDate, timezone);

  // Perform sync with timezone-aware dates
  await syncCalendarTwoWay(localStart, localEnd);
}

