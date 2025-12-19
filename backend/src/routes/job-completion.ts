/**
 * Job Completion API Routes
 * Handles job completion checklists and completion tracking
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/requireAdmin';
import { validateRequest } from '../middleware/validation';
import { body, query, param } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  createChecklistFromTemplate,
  getJobChecklist,
  updateChecklistItem,
  isChecklistComplete,
  getChecklistTemplates,
} from '../services/jobCompletionChecklistService';

const completionRouter = Router();
const routeLogger = logger.withContext('JobCompletionRoutes');

// Apply authentication to all routes
completionRouter.use(requireAuth);

/**
 * GET /api/job-completion/templates
 * Get available checklist templates
 */
completionRouter.get(
  '/templates',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const templates = getChecklistTemplates();

    return res.json({
      data: templates,
    });
  })
);

/**
 * POST /api/job-completion/:jobId/checklist
 * Create a checklist for a job from a template
 */
completionRouter.post(
  '/:jobId/checklist',
  [
    param('jobId').isString().notEmpty(),
    body('templateId').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;
    const { templateId } = req.body;

    const checklist = await createChecklistFromTemplate(jobId, templateId || 'standard');

    routeLogger.info('Checklist created', {
      userId: req.user?.id,
      jobId,
      templateId: templateId || 'standard',
    });

    return res.status(201).json({
      data: checklist,
      message: 'Checklist created successfully',
    });
  })
);

/**
 * GET /api/job-completion/:jobId/checklist
 * Get checklist for a job
 */
completionRouter.get(
  '/:jobId/checklist',
  [param('jobId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;

    const checklist = await getJobChecklist(jobId);

    return res.json({
      data: checklist,
    });
  })
);

/**
 * PATCH /api/job-completion/:jobId/checklist/:itemId
 * Update a checklist item
 */
completionRouter.patch(
  '/:jobId/checklist/:itemId',
  [
    param('jobId').isString().notEmpty(),
    param('itemId').isString().notEmpty(),
    body('completed').isBoolean(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId, itemId } = req.params;
    const { completed } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    try {
      const item = await updateChecklistItem(itemId, completed, req.user.id);

      routeLogger.info('Checklist item updated', {
        userId: req.user.id,
        jobId,
        itemId,
        completed,
      });

      return res.json({
        data: item,
      });
    } catch (error: any) {
      if (error.message.includes('not yet implemented')) {
        return res.status(501).json({
          error: {
            code: 'NOT_IMPLEMENTED',
            message: 'Checklist functionality requires database model. See documentation for migration.',
          },
        });
      }
      throw error;
    }
  })
);

/**
 * GET /api/job-completion/:jobId/status
 * Get completion status for a job
 */
completionRouter.get(
  '/:jobId/status',
  [param('jobId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;

    const status = await isChecklistComplete(jobId);

    return res.json({
      data: status,
    });
  })
);

export default completionRouter;

