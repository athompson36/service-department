/**
 * Webhooks API Routes
 * Handles webhook subscriptions and management
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, body, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  createWebhookSubscription,
  getWebhookSubscriptions,
  updateWebhookSubscription,
  deleteWebhookSubscription,
  getWebhookDeliveryHistory,
  retryWebhookDelivery,
  getWebhookStatistics,
  verifyWebhookSignature,
} from '../services/webhookService';

const webhooksRouter = Router();
const routeLogger = logger.withContext('WebhooksRoutes');

// Apply authentication to all routes
webhooksRouter.use(requireAuth);

/**
 * POST /api/webhooks/subscriptions
 * Create webhook subscription
 */
webhooksRouter.post(
  '/subscriptions',
  [
    body('url').isURL(),
    body('events').isArray({ min: 1 }),
    body('events.*').isString(),
    body('secret').optional().isString(),
    body('headers').optional().isObject(),
    body('retryPolicy').optional().isObject(),
    body('retryPolicy.maxRetries').optional().isInt({ min: 0, max: 10 }),
    body('retryPolicy.retryDelay').optional().isInt({ min: 1000, max: 60000 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { url, events, secret, headers, retryPolicy } = req.body;

    const subscription = await createWebhookSubscription({
      url,
      events,
      secret,
      headers,
      retryPolicy,
    });

    routeLogger.info('Webhook subscription created', {
      userId: req.user?.id,
      url,
      events: events.length,
    });

    return res.status(201).json({
      data: subscription,
      message: 'Webhook subscription created',
    });
  })
);

/**
 * GET /api/webhooks/subscriptions
 * Get webhook subscriptions
 */
webhooksRouter.get(
  '/subscriptions',
  [
    query('active').optional().isBoolean(),
    query('eventType').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { active, eventType } = req.query;

    const subscriptions = await getWebhookSubscriptions({
      active: active === 'true' ? true : active === 'false' ? false : undefined,
      eventType: eventType as string | undefined,
    });

    return res.json({
      data: subscriptions,
      meta: {
        count: subscriptions.length,
      },
    });
  })
);

/**
 * GET /api/webhooks/subscriptions/:id
 * Get webhook subscription by ID
 */
webhooksRouter.get(
  '/subscriptions/:id',
  [param('id').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;

    const subscriptions = await getWebhookSubscriptions();
    const subscription = subscriptions.find(s => s.id === id);

    if (!subscription) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Webhook subscription not found',
        },
      });
    }

    return res.json({
      data: subscription,
    });
  })
);

/**
 * PATCH /api/webhooks/subscriptions/:id
 * Update webhook subscription
 */
webhooksRouter.patch(
  '/subscriptions/:id',
  [
    param('id').isString().notEmpty(),
    body('url').optional().isURL(),
    body('events').optional().isArray({ min: 1 }),
    body('events.*').optional().isString(),
    body('active').optional().isBoolean(),
    body('headers').optional().isObject(),
    body('retryPolicy').optional().isObject(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const { url, events, active, headers, retryPolicy } = req.body;

    const subscription = await updateWebhookSubscription(id, {
      url,
      events,
      active,
      headers,
      retryPolicy,
    });

    routeLogger.info('Webhook subscription updated', {
      userId: req.user?.id,
      subscriptionId: id,
    });

    return res.json({
      data: subscription,
      message: 'Webhook subscription updated',
    });
  })
);

/**
 * DELETE /api/webhooks/subscriptions/:id
 * Delete webhook subscription
 */
webhooksRouter.delete(
  '/subscriptions/:id',
  [param('id').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;

    await deleteWebhookSubscription(id);

    routeLogger.info('Webhook subscription deleted', {
      userId: req.user?.id,
      subscriptionId: id,
    });

    return res.json({
      message: 'Webhook subscription deleted',
    });
  })
);

/**
 * GET /api/webhooks/subscriptions/:id/deliveries
 * Get webhook delivery history
 */
webhooksRouter.get(
  '/subscriptions/:id/deliveries',
  [
    param('id').isString().notEmpty(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('status').optional().isIn(['pending', 'delivered', 'failed', 'retrying']),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const { startDate, endDate, status, limit } = req.query;

    const deliveries = await getWebhookDeliveryHistory(id, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      status: status as any,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: deliveries,
      meta: {
        count: deliveries.length,
      },
    });
  })
);

/**
 * POST /api/webhooks/deliveries/:id/retry
 * Retry failed webhook delivery
 */
webhooksRouter.post(
  '/deliveries/:id/retry',
  [param('id').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;

    await retryWebhookDelivery(id);

    routeLogger.info('Webhook delivery retry initiated', {
      userId: req.user?.id,
      deliveryId: id,
    });

    return res.json({
      message: 'Webhook delivery retry initiated',
    });
  })
);

/**
 * GET /api/webhooks/statistics
 * Get webhook statistics
 */
webhooksRouter.get(
  '/statistics',
  [
    query('subscriptionId').optional().isString(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { subscriptionId, startDate, endDate } = req.query;

    const statistics = await getWebhookStatistics({
      subscriptionId: subscriptionId as string | undefined,
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
    });

    return res.json({
      data: statistics,
    });
  })
);

/**
 * POST /api/webhooks/verify
 * Verify webhook signature (utility endpoint)
 */
webhooksRouter.post(
  '/verify',
  [
    body('payload').isString(),
    body('signature').isString(),
    body('secret').isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { payload, signature, secret } = req.body;

    const isValid = verifyWebhookSignature(payload, signature, secret);

    return res.json({
      data: {
        valid: isValid,
      },
    });
  })
);

export default webhooksRouter;

