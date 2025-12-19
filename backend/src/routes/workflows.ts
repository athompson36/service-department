/**
 * Workflow Routes
 * API endpoints for workflow automation
 */

import { Router, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { asyncHandler } from '../utils/errors';
import { logger } from '../utils/logger';
import { runAutomatedWorkflows } from '../services/workflowService';

const workflowsRouter = Router();
const routeLogger = logger.withContext('WorkflowsRoutes');

// All routes require authentication and admin access
workflowsRouter.use(authenticateApiKey);
workflowsRouter.use(requireAdmin);

/**
 * POST /api/workflows/run
 * Manually trigger automated workflows
 */
workflowsRouter.post('/run', asyncHandler(async (req, res: Response) => {
  routeLogger.debug('Manually triggering automated workflows');

  await runAutomatedWorkflows();

  routeLogger.info('Automated workflows completed');
  res.json({
    success: true,
    message: 'Automated workflows completed successfully',
  });
}));

export default workflowsRouter;

