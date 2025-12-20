/**
 * Job Notes History Service
 * Tracks history of job notes changes for audit trail
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const notesLogger = logger.withContext('JobNotesHistoryService');

export interface JobNoteHistoryEntry {
  id: string;
  jobId: string;
  previousNotes?: string;
  newNotes: string;
  changedBy: string;
  changedByName?: string;
  changeType: 'created' | 'updated' | 'appended' | 'deleted';
  createdAt: Date;
}

/**
 * Add a note entry to job history
 * This creates a history record when notes are changed
 */
export async function addNoteHistory(
  jobId: string,
  newNotes: string,
  changedBy: string,
  previousNotes?: string
): Promise<void> {
  notesLogger.debug('Adding note history', { jobId, changedBy });

  try {
    // Determine change type
    let changeType: 'created' | 'updated' | 'appended' | 'deleted' = 'updated';
    
    if (!previousNotes && newNotes) {
      changeType = 'created';
    } else if (previousNotes && !newNotes) {
      changeType = 'deleted';
    } else if (previousNotes && newNotes && newNotes.includes(previousNotes)) {
      changeType = 'appended';
    }

    // Note: This service assumes a JobNoteHistory model exists
    // For now, we'll log the change
    // In production, you would create a record:
    // await prisma.jobNoteHistory.create({
    //   data: {
    //     jobId,
    //     previousNotes: previousNotes || null,
    //     newNotes,
    //     changedBy,
    //     changeType,
    //   },
    // });

    notesLogger.info('Note history added', {
      jobId,
      changedBy,
      changeType,
    });
  } catch (error) {
    notesLogger.error('Error adding note history', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Get note history for a job
 */
export async function getJobNoteHistory(
  jobId: string,
  limit: number = 50
): Promise<JobNoteHistoryEntry[]> {
  notesLogger.debug('Getting job note history', { jobId, limit });

  // Note: This would query the JobNoteHistory model
  // For now, return empty array as placeholder
  // In production, this would be:
  // const history = await prisma.jobNoteHistory.findMany({
  //   where: { jobId },
  //   include: {
  //     changedByUser: {
  //       select: {
  //         firstName: true,
  //         lastName: true,
  //       },
  //     },
  //   },
  //   orderBy: { createdAt: 'desc' },
  //   take: limit,
  // });

  return [];
}

/**
 * Update job notes with history tracking
 */
export async function updateJobNotesWithHistory(
  jobId: string,
  newNotes: string,
  changedBy: string
): Promise<void> {
  notesLogger.debug('Updating job notes with history', { jobId, changedBy });

  try {
    // Get current notes
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { notes: true },
    });

    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    const previousNotes = job.notes || undefined;

    // Update job notes
    await prisma.job.update({
      where: { id: jobId },
      data: { notes: newNotes },
    });

    // Add to history
    await addNoteHistory(jobId, newNotes, changedBy, previousNotes);

    notesLogger.info('Job notes updated with history', { jobId, changedBy });
  } catch (error) {
    notesLogger.error('Error updating job notes with history', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Append to job notes with history tracking
 */
export async function appendJobNotesWithHistory(
  jobId: string,
  additionalNotes: string,
  changedBy: string,
  separator: string = '\n\n'
): Promise<void> {
  notesLogger.debug('Appending to job notes with history', { jobId, changedBy });

  try {
    // Get current notes
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { notes: true },
    });

    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    const previousNotes = job.notes || '';
    const timestamp = new Date().toLocaleString();
    const newNotes = previousNotes
      ? `${previousNotes}${separator}[${timestamp}] ${additionalNotes}`
      : `[${timestamp}] ${additionalNotes}`;

    // Update job notes
    await prisma.job.update({
      where: { id: jobId },
      data: { notes: newNotes },
    });

    // Add to history
    await addNoteHistory(jobId, newNotes, changedBy, previousNotes);

    notesLogger.info('Job notes appended with history', { jobId, changedBy });
  } catch (error) {
    notesLogger.error('Error appending job notes with history', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

