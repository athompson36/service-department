import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import {
  checkSchedulingConflicts,
  estimateTravelTime,
  syncJobToGoogleCalendar,
  deleteJobFromGoogleCalendar,
  getUpcomingScheduledJobs,
} from "../services/schedulingService";
import { asyncHandler } from "../utils/errors";
import { ValidationError, NotFoundError } from "../utils/errors";
import { logger } from "../utils/logger";
import { validateId, sanitizeString } from "../utils/validation";

const routeLogger = logger.withContext('SchedulingRoute');

export const schedulingRouter = Router();

/**
 * POST /api/jobs/:id/schedule
 * Schedule a job with conflict checking
 */
schedulingRouter.post("/jobs/:id/schedule", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    scheduledFor,
    duration,
    estimatedTravelTime,
    syncToCalendar,
    calendarId,
    accessToken,
    checkConflicts = true,
  } = req.body;
  
  routeLogger.debug(`Scheduling job: ${id}`, { scheduledFor, duration });

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  if (!scheduledFor) {
    throw new ValidationError('scheduledFor is required');
  }

  // Validate scheduledFor date
  const scheduledDate = new Date(scheduledFor);
  if (isNaN(scheduledDate.getTime())) {
    throw new ValidationError('Invalid scheduledFor date format');
  }

  // Validate duration if provided
  const jobDuration = duration ? parseInt(duration.toString()) : 120;
  if (isNaN(jobDuration) || jobDuration <= 0) {
    throw new ValidationError('duration must be a positive number');
  }

  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      customer: true,
    },
  });

  if (!job) {
    throw new NotFoundError('Job', id);
  }

    // jobDuration already declared above, reuse it
    const travelTime = estimatedTravelTime || 30; // Default 30 minutes

    // Check for conflicts if requested
    let conflictCheck = null;
    if (checkConflicts) {
      conflictCheck = await checkSchedulingConflicts(id, scheduledDate, jobDuration);
      
      if (conflictCheck.hasConflict) {
        return res.status(409).json({
          error: {
            code: "SCHEDULING_CONFLICT",
            message: "Scheduling conflicts detected",
            conflicts: conflictCheck.conflicts,
          },
        });
      }
    }

    // Calculate travel time if not provided
    let calculatedTravelTime = travelTime;
    if (!estimatedTravelTime && job.jobSiteAddressLine1) {
      // TODO: Get from address from previous job or office location
      // For now, use default
      calculatedTravelTime = await estimateTravelTime("", job.jobSiteAddressLine1);
    }

    // PRIMARY: Update job with schedule in database FIRST
    // This is the source of truth - all scheduling data is stored here
    const updatedJob = await prisma.job.update({
      where: { id },
      data: {
        scheduledFor: scheduledDate,
        scheduledDuration: jobDuration,
        estimatedTravelTime: calculatedTravelTime,
        status: job.status === "lead" || job.status === "estimating" ? "scheduled" : job.status,
        // Calendar sync status is optional - only set if user requested sync
        calendarSyncStatus: syncToCalendar ? "pending" : null,
        calendarEventId: null, // Will be set if sync succeeds
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
    });

    // SECONDARY: Sync to Google Calendar if requested (OPTIONAL)
    // This happens AFTER database save and does not block scheduling
    let calendarEvent = null;
    let calendarSyncError = null;
    if (syncToCalendar) {
      try {
        // Use provided accessToken/calendarId if available, otherwise use stored credentials
        const event = await syncJobToGoogleCalendar(id, calendarId, accessToken);
        calendarEvent = event;
        
        // Update job with successful sync status
        await prisma.job.update({
          where: { id },
          data: {
            calendarSyncStatus: "synced",
            calendarEventId: event.eventId || null,
          },
        });
      } catch (error: any) {
        console.error("Error syncing to Google Calendar (non-blocking):", error);
        calendarSyncError = error.message;
        
        // Update job with error status, but scheduling still succeeded
        await prisma.job.update({
          where: { id },
          data: {
            calendarSyncStatus: "error",
          },
        });
        // Note: We don't fail the request - scheduling in database is the priority
        routeLogger.warn('Calendar sync failed (non-blocking)', { error: calendarSyncError, jobId: id });
      }
    }

  routeLogger.info(`Scheduled job: ${id}`);
  res.json({
    data: updatedJob,
    conflictCheck,
    calendarEvent: calendarEvent || undefined,
    calendarSyncError: calendarSyncError || undefined,
    message: calendarSyncError 
      ? "Job scheduled successfully. Calendar sync failed but job is saved."
      : "Job scheduled successfully",
  });
}));

/**
 * POST /api/jobs/:id/unschedule
 * Unschedule a job
 */
schedulingRouter.post("/jobs/:id/unschedule", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { deleteFromCalendar, calendarId, accessToken } = req.body;
  
  routeLogger.debug(`Unscheduling job: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  const job = await prisma.job.findUnique({
    where: { id },
  });

  if (!job) {
    throw new NotFoundError('Job', id);
  }

  // PRIMARY: Update job in database FIRST (remove schedule)
  // This is the source of truth
  const updatedJob = await prisma.job.update({
    where: { id },
    data: {
      scheduledFor: null,
      scheduledDuration: null,
      estimatedTravelTime: null,
      calendarEventId: null,
      calendarSyncStatus: null,
      status: job.status === "scheduled" ? "estimating" : job.status,
    },
  });

  // SECONDARY: Delete from Google Calendar if requested (OPTIONAL)
  // This happens AFTER database update and does not block unscheduling
  if (deleteFromCalendar && job.calendarEventId) {
    try {
      // Use provided accessToken/calendarId if available, otherwise use stored credentials
      await deleteJobFromGoogleCalendar(id, calendarId, accessToken);
    } catch (error: any) {
      routeLogger.warn('Calendar deletion failed (non-blocking)', { error: error.message, jobId: id });
      // Continue - unscheduling in database already succeeded
    }
  }

  routeLogger.info(`Unscheduled job: ${id}`);
  res.json({
    data: updatedJob,
    message: "Job unscheduled successfully",
  });
}));

/**
 * GET /api/jobs/:id/conflicts
 * Check for scheduling conflicts without scheduling
 */
schedulingRouter.get("/jobs/:id/conflicts", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { scheduledFor, duration, bufferMinutes } = req.query;
  
  routeLogger.debug(`Checking conflicts for job: ${id}`, { scheduledFor, duration, bufferMinutes });

  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  if (!scheduledFor) {
    throw new ValidationError('scheduledFor query parameter is required');
  }

  const scheduledDate = new Date(scheduledFor as string);
  if (isNaN(scheduledDate.getTime())) {
    throw new ValidationError('Invalid scheduledFor date format');
  }

  const jobDuration = duration ? parseInt(duration as string) : 120;
  if (isNaN(jobDuration) || jobDuration <= 0) {
    throw new ValidationError('duration must be a positive number');
  }

  const buffer = bufferMinutes ? parseInt(bufferMinutes as string) : 30;
  if (isNaN(buffer) || buffer < 0) {
    throw new ValidationError('bufferMinutes must be a non-negative number');
  }

  const conflictCheck = await checkSchedulingConflicts(id, scheduledDate, jobDuration, buffer);

  routeLogger.info(`Checked conflicts for job: ${id}`);
  res.json({
    data: conflictCheck,
  });
}));

/**
 * GET /api/scheduling/upcoming
 * Get upcoming scheduled jobs
 */
schedulingRouter.get("/scheduling/upcoming", asyncHandler(async (req: Request, res: Response) => {
  const { days, startDate, endDate } = req.query;
  
  routeLogger.debug('Fetching upcoming scheduled jobs', { days, startDate, endDate });
  
  let start: Date;
  let end: Date;
  
  if (startDate && endDate) {
    start = new Date(startDate as string);
    end = new Date(endDate as string);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new ValidationError('Invalid startDate or endDate format');
    }
    if (start > end) {
      throw new ValidationError('startDate must be before endDate');
    }
  } else {
    const daysCount = days ? parseInt(days as string) : 7;
    if (isNaN(daysCount) || daysCount < 0) {
      throw new ValidationError('days must be a non-negative number');
    }
    start = new Date();
    end = new Date();
    end.setDate(end.getDate() + daysCount);
  }

  // Get jobs from database (source of truth)
  const jobs = await getUpcomingScheduledJobs(start, end);

  routeLogger.info(`Fetched ${jobs.length} upcoming scheduled jobs`);
  res.json({
    data: jobs,
    summary: {
      count: jobs.length,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    },
  });
}));

/**
 * POST /api/jobs/:id/sync-calendar
 * Manually sync a job to Google Calendar
 */
schedulingRouter.post("/jobs/:id/sync-calendar", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { calendarId, accessToken } = req.body;
  
  routeLogger.debug(`Syncing job to calendar: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  // Verify job exists
  const job = await prisma.job.findUnique({
    where: { id },
  });

  if (!job) {
    throw new NotFoundError('Job', id);
  }

  // Sanitize calendarId if provided
  const sanitizedCalendarId = calendarId ? sanitizeString(calendarId, 255) : undefined;
  const sanitizedAccessToken = accessToken ? sanitizeString(accessToken, 500) : undefined;

  // calendarId and accessToken are optional - will use stored credentials if not provided
  const event = await syncJobToGoogleCalendar(id, sanitizedCalendarId, sanitizedAccessToken);

  routeLogger.info(`Synced job to calendar: ${id}`);
  res.json({
    data: event,
    message: "Job synced to calendar successfully",
  });
}));

