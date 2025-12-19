/**
 * Job Photos API Routes
 * Handles job photo management and organization
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, query, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getJobPhotos,
  getJobPhotoSummary,
  categorizePhoto,
  deleteJobPhoto,
  getJobPhotosByCategory,
  getPhotoStatistics,
} from '../services/jobPhotoService';

const jobPhotosRouter = Router();
const routeLogger = logger.withContext('JobPhotosRoutes');

// Apply authentication to all routes
jobPhotosRouter.use(requireAuth);

/**
 * GET /api/job-photos/:jobId
 * Get all photos for a job
 */
jobPhotosRouter.get(
  '/:jobId',
  [
    param('jobId').isString().notEmpty(),
    query('category').optional().isIn(['before', 'during', 'after', 'material', 'issue', 'completion']),
    query('uploadedBy').optional().isString(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;
    const { category, uploadedBy, limit } = req.query;

    const photos = await getJobPhotos(jobId, {
      category: category as any,
      uploadedBy: uploadedBy as string | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    routeLogger.info('Job photos retrieved', {
      userId: req.user?.id,
      jobId,
      photoCount: photos.length,
    });

    return res.json({
      data: photos,
      meta: {
        count: photos.length,
      },
    });
  })
);

/**
 * GET /api/job-photos/:jobId/summary
 * Get photo summary for a job
 */
jobPhotosRouter.get(
  '/:jobId/summary',
  [param('jobId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;

    const summary = await getJobPhotoSummary(jobId);

    return res.json({
      data: summary,
    });
  })
);

/**
 * GET /api/job-photos/:jobId/category/:category
 * Get photos by category
 */
jobPhotosRouter.get(
  '/:jobId/category/:category',
  [
    param('jobId').isString().notEmpty(),
    param('category').isIn(['before', 'during', 'after', 'material', 'issue', 'completion']),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId, category } = req.params;

    const photos = await getJobPhotosByCategory(jobId, category as any);

    return res.json({
      data: photos,
      meta: {
        count: photos.length,
        category,
      },
    });
  })
);

/**
 * PATCH /api/job-photos/:photoId/categorize
 * Categorize a photo
 */
jobPhotosRouter.patch(
  '/:photoId/categorize',
  [
    param('photoId').isString().notEmpty(),
    body('category').isIn(['before', 'during', 'after', 'material', 'issue', 'completion']),
    body('tags').optional().isArray(),
    body('tags.*').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { photoId } = req.params;
    const { category, tags } = req.body;

    const photo = await categorizePhoto(photoId, category, tags);

    routeLogger.info('Photo categorized', {
      userId: req.user?.id,
      photoId,
      category,
    });

    return res.json({
      data: photo,
    });
  })
);

/**
 * DELETE /api/job-photos/:photoId
 * Delete a photo
 */
jobPhotosRouter.delete(
  '/:photoId',
  [param('photoId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { photoId } = req.params;

    await deleteJobPhoto(photoId);

    routeLogger.info('Photo deleted', {
      userId: req.user?.id,
      photoId,
    });

    return res.json({
      message: 'Photo deleted successfully',
    });
  })
);

/**
 * GET /api/job-photos/statistics
 * Get photo statistics across all jobs
 */
jobPhotosRouter.get(
  '/statistics',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate } = req.query;

    const statistics = await getPhotoStatistics({
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
    });

    return res.json({
      data: statistics,
    });
  })
);

export default jobPhotosRouter;

