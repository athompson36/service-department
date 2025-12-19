/**
 * Customer Communication History API Routes
 * Handles customer communication tracking
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { body, param, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getCustomerCommunicationHistory,
  getJobCommunicationHistory,
  recordEmailCommunication,
  recordCallCommunication,
  recordSMSCommunication,
  recordNoteCommunication,
} from '../services/customerCommunicationService';

const communicationsRouter = Router();
const routeLogger = logger.withContext('CustomerCommunicationsRoutes');

// Apply authentication to all routes
communicationsRouter.use(requireAuth);

/**
 * GET /api/customer-communications/:customerId
 * Get communication history for a customer
 */
communicationsRouter.get(
  '/:customerId',
  [
    param('customerId').isString().notEmpty(),
    query('jobId').optional().isString(),
    query('type').optional().isIn(['email', 'call', 'sms', 'meeting', 'note', 'quote', 'invoice', 'payment']),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('offset').optional().isInt({ min: 0 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const { jobId, type, limit, offset } = req.query;

    const result = await getCustomerCommunicationHistory(customerId, {
      jobId: jobId as string | undefined,
      type: type as any,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      offset: offset ? parseInt(offset as string, 10) : undefined,
    });

    routeLogger.info('Customer communication history retrieved', {
      userId: req.user?.id,
      customerId,
      count: result.communications.length,
    });

    return res.json({
      data: result.communications,
      meta: {
        total: result.total,
        count: result.communications.length,
      },
    });
  })
);

/**
 * GET /api/customer-communications/job/:jobId
 * Get communication history for a job
 */
communicationsRouter.get(
  '/job/:jobId',
  [
    param('jobId').isString().notEmpty(),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

    const history = await getJobCommunicationHistory(jobId, limit);

    routeLogger.info('Job communication history retrieved', {
      userId: req.user?.id,
      jobId,
      count: history.length,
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
 * POST /api/customer-communications/:customerId/email
 * Record an email communication
 */
communicationsRouter.post(
  '/:customerId/email',
  [
    param('customerId').isString().notEmpty(),
    body('jobId').optional().isString(),
    body('direction').isIn(['inbound', 'outbound']),
    body('subject').isString().notEmpty(),
    body('content').isString().notEmpty(),
    body('from').isString().notEmpty(),
    body('to').isString().notEmpty(),
    body('userId').optional().isString(),
    body('metadata').optional().isObject(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const data = req.body;

    const communication = await recordEmailCommunication(customerId, {
      ...data,
      userId: data.userId || req.user?.id,
    });

    routeLogger.info('Email communication recorded', {
      userId: req.user?.id,
      customerId,
    });

    return res.status(201).json({
      data: communication,
      message: 'Email communication recorded',
    });
  })
);

/**
 * POST /api/customer-communications/:customerId/call
 * Record a call communication
 */
communicationsRouter.post(
  '/:customerId/call',
  [
    param('customerId').isString().notEmpty(),
    body('jobId').optional().isString(),
    body('direction').isIn(['inbound', 'outbound']),
    body('content').isString().notEmpty(),
    body('from').isString().notEmpty(),
    body('to').isString().notEmpty(),
    body('userId').optional().isString(),
    body('duration').optional().isInt({ min: 0 }),
    body('metadata').optional().isObject(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const data = req.body;

    const communication = await recordCallCommunication(customerId, {
      ...data,
      userId: data.userId || req.user?.id,
    });

    routeLogger.info('Call communication recorded', {
      userId: req.user?.id,
      customerId,
    });

    return res.status(201).json({
      data: communication,
      message: 'Call communication recorded',
    });
  })
);

/**
 * POST /api/customer-communications/:customerId/sms
 * Record an SMS communication
 */
communicationsRouter.post(
  '/:customerId/sms',
  [
    param('customerId').isString().notEmpty(),
    body('jobId').optional().isString(),
    body('direction').isIn(['inbound', 'outbound']),
    body('content').isString().notEmpty(),
    body('from').isString().notEmpty(),
    body('to').isString().notEmpty(),
    body('userId').optional().isString(),
    body('metadata').optional().isObject(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const data = req.body;

    const communication = await recordSMSCommunication(customerId, {
      ...data,
      userId: data.userId || req.user?.id,
    });

    routeLogger.info('SMS communication recorded', {
      userId: req.user?.id,
      customerId,
    });

    return res.status(201).json({
      data: communication,
      message: 'SMS communication recorded',
    });
  })
);

/**
 * POST /api/customer-communications/:customerId/note
 * Record an internal note
 */
communicationsRouter.post(
  '/:customerId/note',
  [
    param('customerId').isString().notEmpty(),
    body('jobId').optional().isString(),
    body('content').isString().notEmpty(),
    body('metadata').optional().isObject(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const { jobId, content, metadata } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const communication = await recordNoteCommunication(customerId, {
      jobId,
      content,
      userId: req.user.id,
      metadata,
    });

    routeLogger.info('Note communication recorded', {
      userId: req.user.id,
      customerId,
    });

    return res.status(201).json({
      data: communication,
      message: 'Note recorded',
    });
  })
);

export default communicationsRouter;

