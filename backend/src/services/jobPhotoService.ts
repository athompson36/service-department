/**
 * Job Photo Management Service
 * Manages and organizes photos for jobs
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import fs from 'fs';
import path from 'path';

const photoLogger = logger.withContext('JobPhotoService');

export interface JobPhoto {
  id: string;
  jobId: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  filePath: string;
  uploadedBy?: string;
  uploadedVia?: string;
  description?: string;
  category?: string; // "before", "during", "after", "material", "issue", "completion"
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface JobPhotoSummary {
  jobId: string;
  totalPhotos: number;
  totalSize: number; // in bytes
  byCategory: Record<string, number>;
  byUploader: Record<string, number>;
  recentPhotos: JobPhoto[];
}

/**
 * Get all photos for a job
 */
export async function getJobPhotos(
  jobId: string,
  options?: {
    category?: string;
    uploadedBy?: string;
    limit?: number;
  }
): Promise<JobPhoto[]> {
  photoLogger.debug('Getting job photos', { jobId, options });

  const where: any = {
    jobId,
    mimeType: {
      startsWith: 'image/',
    },
  };

  if (options?.category) {
    // Note: Category would need to be stored in description or metadata
    // For now, we'll filter by description containing the category
    where.description = {
      contains: options.category,
    };
  }

  if (options?.uploadedBy) {
    where.uploadedBy = options.uploadedBy;
  }

  const files = await prisma.jobFile.findMany({
    where,
    orderBy: {
      createdAt: 'desc',
    },
    take: options?.limit,
  });

  return files.map((file: any) => ({
    id: file.id,
    jobId: file.jobId,
    fileName: file.fileName,
    originalName: file.originalName,
    mimeType: file.mimeType,
    fileSize: file.fileSize,
    filePath: file.filePath,
    uploadedBy: file.uploadedBy || undefined,
    uploadedVia: file.uploadedVia || undefined,
    description: file.description || undefined,
    category: extractCategoryFromDescription(file.description),
    tags: extractTagsFromDescription(file.description),
    createdAt: file.createdAt,
    updatedAt: file.updatedAt,
  }));
}

/**
 * Get photo summary for a job
 */
export async function getJobPhotoSummary(jobId: string): Promise<JobPhotoSummary> {
  photoLogger.debug('Getting job photo summary', { jobId });

  const photos = await getJobPhotos(jobId);

  const byCategory: Record<string, number> = {};
  const byUploader: Record<string, number> = {};
  let totalSize = 0;

  for (const photo of photos) {
    totalSize += photo.fileSize;

    const category = photo.category || 'uncategorized';
    byCategory[category] = (byCategory[category] || 0) + 1;

    const uploader = photo.uploadedBy || 'unknown';
    byUploader[uploader] = (byUploader[uploader] || 0) + 1;
  }

  return {
    jobId,
    totalPhotos: photos.length,
    totalSize,
    byCategory,
    byUploader,
    recentPhotos: photos.slice(0, 10),
  };
}

/**
 * Categorize photo
 */
export async function categorizePhoto(
  photoId: string,
  category: 'before' | 'during' | 'after' | 'material' | 'issue' | 'completion',
  tags?: string[]
): Promise<JobPhoto> {
  photoLogger.debug('Categorizing photo', { photoId, category, tags });

  const file = await prisma.jobFile.findUnique({
    where: { id: photoId },
  });

  if (!file) {
    throw new Error(`Photo ${photoId} not found`);
  }

  if (!file.mimeType.startsWith('image/')) {
    throw new Error(`File ${photoId} is not an image`);
  }

  // Update description with category and tags
  const currentDescription = file.description || '';
  const categoryTag = `[category:${category}]`;
  const tagsStr = tags && tags.length > 0 ? `[tags:${tags.join(',')}]` : '';
  const newDescription = `${currentDescription} ${categoryTag} ${tagsStr}`.trim();

  const updated = await prisma.jobFile.update({
    where: { id: photoId },
    data: {
      description: newDescription,
    },
  });

  return {
    id: updated.id,
    jobId: updated.jobId,
    fileName: updated.fileName,
    originalName: updated.originalName,
    mimeType: updated.mimeType,
    fileSize: updated.fileSize,
    filePath: updated.filePath,
    uploadedBy: updated.uploadedBy || undefined,
    uploadedVia: updated.uploadedVia || undefined,
    description: updated.description || undefined,
    category,
    tags,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

/**
 * Delete photo
 */
export async function deleteJobPhoto(photoId: string): Promise<void> {
  photoLogger.debug('Deleting job photo', { photoId });

  const file = await prisma.jobFile.findUnique({
    where: { id: photoId },
  });

  if (!file) {
    throw new Error(`Photo ${photoId} not found`);
  }

  // Delete file from filesystem
  if (fs.existsSync(file.filePath)) {
    try {
      fs.unlinkSync(file.filePath);
    } catch (error) {
      photoLogger.error('Error deleting file from filesystem', error instanceof Error ? error : new Error(String(error)));
    }
  }

  // Delete database record
  await prisma.jobFile.delete({
    where: { id: photoId },
  });

  photoLogger.info('Job photo deleted', { photoId });
}

/**
 * Get photos by category
 */
export async function getJobPhotosByCategory(
  jobId: string,
  category: 'before' | 'during' | 'after' | 'material' | 'issue' | 'completion'
): Promise<JobPhoto[]> {
  return getJobPhotos(jobId, { category });
}

/**
 * Extract category from description
 */
function extractCategoryFromDescription(description?: string | null): string | undefined {
  if (!description) return undefined;

  const categoryMatch = description.match(/\[category:(\w+)\]/);
  return categoryMatch ? categoryMatch[1] : undefined;
}

/**
 * Extract tags from description
 */
function extractTagsFromDescription(description?: string | null): string[] | undefined {
  if (!description) return undefined;

  const tagsMatch = description.match(/\[tags:([^\]]+)\]/);
  if (!tagsMatch) return undefined;

  return tagsMatch[1].split(',').map(tag => tag.trim());
}

/**
 * Get photo statistics across all jobs
 */
export async function getPhotoStatistics(options?: {
  startDate?: Date;
  endDate?: Date;
}): Promise<{
  totalPhotos: number;
  totalSize: number;
  averagePhotosPerJob: number;
  byCategory: Record<string, number>;
  byMonth: Array<{ month: string; count: number; size: number }>;
}> {
  photoLogger.debug('Getting photo statistics', { options });

  const where: any = {
    mimeType: {
      startsWith: 'image/',
    },
  };

  if (options?.startDate || options?.endDate) {
    where.createdAt = {};
    if (options.startDate) {
      where.createdAt.gte = options.startDate;
    }
    if (options.endDate) {
      where.createdAt.lte = options.endDate;
    }
  }

  const photos = await prisma.jobFile.findMany({
    where,
    select: {
      id: true,
      jobId: true,
      fileSize: true,
      description: true,
      createdAt: true,
    },
  });

  const totalPhotos = photos.length;
  const totalSize = photos.reduce((sum: any, p: any) => sum + p.fileSize, 0);

  // Get unique jobs
  const uniqueJobs = new Set(photos.map((p: any) => p.jobId));
  const averagePhotosPerJob = uniqueJobs.size > 0 ? totalPhotos / uniqueJobs.size : 0;

  // Group by category
  const byCategory: Record<string, number> = {};
  for (const photo of photos) {
    const category = extractCategoryFromDescription(photo.description) || 'uncategorized';
    byCategory[category] = (byCategory[category] || 0) + 1;
  }

  // Group by month
  const byMonth = new Map<string, { count: number; size: number }>();
  for (const photo of photos) {
    const month = photo.createdAt.toISOString().slice(0, 7); // YYYY-MM
    const existing = byMonth.get(month) || { count: 0, size: 0 };
    existing.count++;
    existing.size += photo.fileSize;
    byMonth.set(month, existing);
  }

  return {
    totalPhotos,
    totalSize,
    averagePhotosPerJob,
    byCategory,
    byMonth: Array.from(byMonth.entries())
      .map(([month, data]) => ({ month, ...data }))
      .sort((a, b) => a.month.localeCompare(b.month)),
  };
}

