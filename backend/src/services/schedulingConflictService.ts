/**
 * Scheduling Conflict Detection Service
 * Detects scheduling conflicts including employee availability, double-booking, and resource conflicts
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const conflictLogger = logger.withContext('SchedulingConflictService');

export interface SchedulingConflict {
  type: 'employee_unavailable' | 'double_booking' | 'travel_time' | 'resource_conflict';
  severity: 'error' | 'warning';
  jobId: string;
  jobNumber?: string;
  employeeId?: string;
  employeeName?: string;
  conflictingJobId?: string;
  conflictingJobNumber?: string;
  message: string;
  suggestedResolution?: string;
}

export interface ConflictCheckResult {
  hasConflicts: boolean;
  conflicts: SchedulingConflict[];
  canSchedule: boolean;
}

/**
 * Check for scheduling conflicts for a job
 */
export async function checkSchedulingConflicts(
  jobId: string,
  scheduledFor: Date,
  scheduledDuration: number, // in minutes
  employeeIds?: string[]
): Promise<ConflictCheckResult> {
  conflictLogger.debug('Checking scheduling conflicts', { jobId, scheduledFor, scheduledDuration, employeeIds });

  const conflicts: SchedulingConflict[] = [];

  try {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        assignments: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        customer: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    const scheduledEnd = new Date(scheduledFor.getTime() + scheduledDuration * 60 * 1000);

    // Get employees to check (from assignment or provided list)
    const employeesToCheck = employeeIds || job.assignments.map((a: any) => a.userId);

    // Check each employee for conflicts
    for (const employeeId of employeesToCheck) {
      const employee = job.assignments.find((a: any) => a.userId === employeeId)?.user || 
        await prisma.user.findUnique({
          where: { id: employeeId },
          select: { id: true, firstName: true, lastName: true },
        });

      if (!employee) continue;

      const employeeName = `${employee.firstName} ${employee.lastName}`;

      // Check for double-booking (employee already scheduled for another job)
      const conflictingJobs = await prisma.job.findMany({
        where: {
          AND: [
            { id: { not: jobId } },
            { status: { in: ['scheduled', 'working'] } },
            {
              scheduledFor: {
                not: null,
              },
            },
            {
              assignments: {
                some: {
                  userId: employeeId,
                },
              },
            },
            {
              OR: [
                // Overlapping start times
                {
                  AND: [
                    { scheduledFor: { gte: scheduledFor } },
                    { scheduledFor: { lt: scheduledEnd } },
                  ],
                },
                // Overlapping end times
                {
                  AND: [
                    {
                      scheduledFor: {
                        lte: scheduledFor,
                      },
                    },
                    {
                      scheduledFor: {
                        gte: new Date(scheduledFor.getTime() - (job.scheduledDuration || 0) * 60 * 1000),
                      },
                    },
                  ],
                },
                // Job starts during another job
                {
                  AND: [
                    {
                      scheduledFor: { lte: scheduledFor },
                    },
                    {
                      scheduledFor: {
                        gte: new Date(
                          scheduledFor.getTime() - (job.scheduledDuration || 0) * 60 * 1000
                        ),
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        include: {
          customer: {
            select: {
              name: true,
            },
          },
        },
      });

      for (const conflictingJob of conflictingJobs) {
        const conflictStart = conflictingJob.scheduledFor!;
        const conflictDuration = conflictingJob.scheduledDuration || 0;
        const conflictEnd = new Date(conflictStart.getTime() + conflictDuration * 60 * 1000);

        conflicts.push({
          type: 'double_booking',
          severity: 'error',
          jobId,
          jobNumber: job.jobNumber || undefined,
          employeeId,
          employeeName,
          conflictingJobId: conflictingJob.id,
          conflictingJobNumber: conflictingJob.jobNumber || undefined,
          message: `${employeeName} is already scheduled for job ${conflictingJob.jobNumber || conflictingJob.id} (${conflictingJob.customer.name}) during this time`,
          suggestedResolution: `Reschedule one of the jobs or assign a different employee`,
        });
      }

      // Check for travel time conflicts (jobs too close together geographically)
      if (job.scheduledFor && job.jobSiteAddressLine1) {
        const previousJobs = await prisma.job.findMany({
          where: {
            AND: [
              { id: { not: jobId } },
              { status: { in: ['scheduled', 'working'] } },
              {
                scheduledFor: {
                  not: null,
                },
              },
              {
                scheduledFor: {
                  lt: scheduledFor,
                },
              },
              {
                assignments: {
                  some: {
                    userId: employeeId,
                  },
                },
              },
            ],
          },
          orderBy: {
            scheduledFor: 'desc',
          },
          take: 1,
          include: {
            customer: {
              select: {
                name: true,
              },
            },
          },
        });

        if (previousJobs.length > 0) {
          const previousJob = previousJobs[0];
          const previousEnd = new Date(
            previousJob.scheduledFor!.getTime() + (previousJob.scheduledDuration || 0) * 60 * 1000
          );
          const timeBetween = scheduledFor.getTime() - previousEnd.getTime();
          const minutesBetween = timeBetween / (1000 * 60);

          // If jobs are in different locations and not enough time for travel
          if (
            previousJob.jobSiteAddressLine1 !== job.jobSiteAddressLine1 &&
            minutesBetween < (job.estimatedTravelTime || 30)
          ) {
            conflicts.push({
              type: 'travel_time',
              severity: 'warning',
              jobId,
              jobNumber: job.jobNumber || undefined,
              employeeId,
              employeeName,
              conflictingJobId: previousJob.id,
              conflictingJobNumber: previousJob.jobNumber || undefined,
              message: `${employeeName} may not have enough travel time between jobs. Previous job ends at ${previousEnd.toLocaleTimeString()}, this job starts at ${scheduledFor.toLocaleTimeString()} (${Math.floor(minutesBetween)} minutes apart)`,
              suggestedResolution: `Add ${(job.estimatedTravelTime || 30) - minutesBetween} minutes between jobs or verify travel time`,
            });
          }
        }
      }
    }

    // Check for resource conflicts (same customer, same time, different employees)
    const sameCustomerJobs = await prisma.job.findMany({
      where: {
        AND: [
          { id: { not: jobId } },
          { customerId: job.customerId },
          { status: { in: ['scheduled', 'working'] } },
          {
            scheduledFor: {
              not: null,
            },
          },
          {
            OR: [
              {
                scheduledFor: {
                  gte: scheduledFor,
                  lt: scheduledEnd,
                },
              },
              {
                scheduledFor: {
                  lte: scheduledFor,
                  gte: new Date(scheduledFor.getTime() - (job.scheduledDuration || 0) * 60 * 1000),
                },
              },
            ],
          },
        ],
      },
    });

    if (sameCustomerJobs.length > 0) {
      conflicts.push({
        type: 'resource_conflict',
        severity: 'warning',
        jobId,
        jobNumber: job.jobNumber || undefined,
        conflictingJobId: sameCustomerJobs[0].id,
        conflictingJobNumber: sameCustomerJobs[0].jobNumber || undefined,
        message: `Another job for ${job.customer.name} is scheduled at the same time`,
        suggestedResolution: `Verify this is intentional (multiple crews) or reschedule one of the jobs`,
      });
    }

    const hasConflicts = conflicts.length > 0;
    const canSchedule = !conflicts.some(c => c.severity === 'error');

    conflictLogger.info('Scheduling conflict check complete', {
      jobId,
      hasConflicts,
      canSchedule,
      conflictCount: conflicts.length,
    });

    return {
      hasConflicts,
      conflicts,
      canSchedule,
    };
  } catch (error) {
    conflictLogger.error('Error checking scheduling conflicts', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Check conflicts for multiple jobs
 */
export async function checkBulkSchedulingConflicts(
  jobIds: string[]
): Promise<Map<string, ConflictCheckResult>> {
  const results = new Map<string, ConflictCheckResult>();

  for (const jobId of jobIds) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: {
        id: true,
        scheduledFor: true,
        scheduledDuration: true,
        assignments: {
          select: {
            userId: true,
          },
        },
      },
    });

    if (job && job.scheduledFor) {
      const result = await checkSchedulingConflicts(
        jobId,
        job.scheduledFor,
        job.scheduledDuration || 0,
        job.assignments.map((a: any) => a.userId)
      );
      results.set(jobId, result);
    }
  }

  return results;
}

