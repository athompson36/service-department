/**
 * Job Notes History API Routes
 * Handles job notes with history tracking
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { body, param, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getJobNoteHistory,
  updateJobNotesWithHistory,
  appendJobNotesWithHistory,
} from '../services/jobNotesHistoryService';

const notesRouter = Router();
const routeLogger = logger.withContext('JobNotesRoutes');

// Apply authentication to all routes
notesRouter.use(requireAuth);

/**
 * GET /api/job-notes/:jobId/history
 * Get note history for a job
 */
notesRouter.get(
  '/:jobId/history',
  [
    param('jobId').isString().notEmpty(),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

    const history = await getJobNoteHistory(jobId, limit);

    routeLogger.info('Job note history retrieved', {
      userId: req.user?.id,
      jobId,
      historyCount: history.length,
    });

    return res.json({
      data: history,
      meta: {
        count: history.length,
      },
    });
  })
);

/**
 * PUT /api/job-notes/:jobId
 * Update job notes with history tracking
 */
notesRouter.put(
  '/:jobId',
  [
    param('jobId').isString().notEmpty(),
    body('notes').isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;
    const { notes } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    await updateJobNotesWithHistory(jobId, notes, req.user.id);

    routeLogger.info('Job notes updated with history', {
      userId: req.user.id,
      jobId,
    });

    return res.json({
      message: 'Job notes updated successfully',
    });
  })
);

/**
 * POST /api/job-notes/:jobId/append
 * Append to job notes with history tracking
 */
notesRouter.post(
  '/:jobId/append',
  [
    param('jobId').isString().notEmpty(),
    body('notes').isString().notEmpty(),
    body('separator').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;
    const { notes, separator } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    await appendJobNotesWithHistory(jobId, notes, req.user.id, separator);

    routeLogger.info('Job notes appended with history', {
      userId: req.user.id,
      jobId,
    });

    return res.json({
      message: 'Notes appended successfully',
    });
  })
);

export default notesRouter;

