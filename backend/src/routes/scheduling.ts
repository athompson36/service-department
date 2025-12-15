import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import {
  checkSchedulingConflicts,
  estimateTravelTime,
  syncJobToGoogleCalendar,
  deleteJobFromGoogleCalendar,
  getUpcomingScheduledJobs,
} from "../services/schedulingService";

export const schedulingRouter = Router();

/**
 * POST /api/jobs/:id/schedule
 * Schedule a job with conflict checking
 */
schedulingRouter.post("/jobs/:id/schedule", async (req: Request, res: Response) => {
  try {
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

    if (!scheduledFor) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "scheduledFor is required",
        },
      });
    }

    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        customer: true,
      },
    });

    if (!job) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Job not found",
        },
      });
    }

    const scheduledDate = new Date(scheduledFor);
    const jobDuration = duration || 120; // Default 2 hours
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
      }
    }

    res.json({
      data: updatedJob,
      conflictCheck,
      calendarEvent: calendarEvent || undefined,
      calendarSyncError: calendarSyncError || undefined,
      message: calendarSyncError 
        ? "Job scheduled successfully. Calendar sync failed but job is saved."
        : "Job scheduled successfully",
    });
  } catch (error: any) {
    console.error("Error scheduling job:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to schedule job",
      },
    });
  }
});

/**
 * POST /api/jobs/:id/unschedule
 * Unschedule a job
 */
schedulingRouter.post("/jobs/:id/unschedule", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { deleteFromCalendar, calendarId, accessToken } = req.body;

    const job = await prisma.job.findUnique({
      where: { id },
    });

    if (!job) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Job not found",
        },
      });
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
        console.error("Error deleting from Google Calendar (non-blocking):", error);
        // Continue - unscheduling in database already succeeded
      }
    }

    res.json({
      data: updatedJob,
      message: "Job unscheduled successfully",
    });
  } catch (error: any) {
    console.error("Error unscheduling job:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to unschedule job",
      },
    });
  }
});

/**
 * GET /api/jobs/:id/conflicts
 * Check for scheduling conflicts without scheduling
 */
schedulingRouter.get("/jobs/:id/conflicts", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { scheduledFor, duration, bufferMinutes } = req.query;

    if (!scheduledFor) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "scheduledFor query parameter is required",
        },
      });
    }

    const scheduledDate = new Date(scheduledFor as string);
    const jobDuration = duration ? parseInt(duration as string) : 120;
    const buffer = bufferMinutes ? parseInt(bufferMinutes as string) : 30;

    const conflictCheck = await checkSchedulingConflicts(id, scheduledDate, jobDuration, buffer);

    res.json({
      data: conflictCheck,
    });
  } catch (error: any) {
    console.error("Error checking conflicts:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to check conflicts",
      },
    });
  }
});

/**
 * GET /api/scheduling/upcoming
 * Get upcoming scheduled jobs
 */
schedulingRouter.get("/scheduling/upcoming", async (req: Request, res: Response) => {
  try {
    const { days, startDate, endDate } = req.query;
    
    let start: Date;
    let end: Date;
    
    if (startDate && endDate) {
      start = new Date(startDate as string);
      end = new Date(endDate as string);
    } else {
      const daysCount = days ? parseInt(days as string) : 7;
      start = new Date();
      end = new Date();
      end.setDate(end.getDate() + daysCount);
    }

    // Get jobs from database (source of truth)
    const jobs = await getUpcomingScheduledJobs(start, end);

    res.json({
      data: jobs,
      summary: {
        count: jobs.length,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      },
    });
  } catch (error: any) {
    console.error("Error fetching upcoming jobs:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch upcoming jobs",
      },
    });
  }
});

/**
 * POST /api/jobs/:id/sync-calendar
 * Manually sync a job to Google Calendar
 */
schedulingRouter.post("/jobs/:id/sync-calendar", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { calendarId, accessToken } = req.body;

    // calendarId and accessToken are optional - will use stored credentials if not provided
    const event = await syncJobToGoogleCalendar(id, calendarId, accessToken);

    res.json({
      data: event,
      message: "Job synced to calendar successfully",
    });
  } catch (error: any) {
    console.error("Error syncing job to calendar:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to sync job to calendar",
      },
    });
  }
});

