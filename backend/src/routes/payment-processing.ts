/**
 * Payment Processing API Routes
 * Handles online payment processing integration
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticateApiKey, optionalAuthenticateApiKey } from '../middleware/auth';
import { param, body, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  createPaymentIntent,
  processPaymentWebhook,
  getPaymentProcessorConfig,
  getPaymentLink,
} from '../services/paymentProcessingService';

const paymentProcessingRouter = Router();
const routeLogger = logger.withContext('PaymentProcessingRoutes');

/**
 * POST /api/payment-processing/intent
 * Create payment intent for an invoice
 * Requires authentication for admin, optional for customers
 */
paymentProcessingRouter.post(
  '/intent',
  optionalAuthenticateApiKey,
  [
    body('invoiceId').isString().notEmpty(),
    body('processorType').optional().isIn(['stripe', 'paypal', 'square', 'manual']),
    body('amount').optional().isFloat({ min: 0.01 }),
    body('customerEmail').optional().isEmail(),
    body('customerName').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { invoiceId, processorType, amount, customerEmail, customerName, metadata } = (req as any).body;

    const intent = await createPaymentIntent(
      invoiceId,
      processorType || 'stripe',
      {
        amount,
        customerEmail,
        customerName,
        metadata,
      }
    );

    routeLogger.info('Payment intent created', {
      userId: req.user?.id,
      invoiceId,
      processorType: processorType || 'stripe',
    });

    return res.status(201).json({
      data: intent,
      message: 'Payment intent created',
    });
  })
);

/**
 * GET /api/payment-processing/link/:invoiceId
 * Get payment link for an invoice
 * Public endpoint (no auth required for customers)
 */
paymentProcessingRouter.get(
  '/link/:invoiceId',
  [
    param('invoiceId').isString().notEmpty(),
    query('processor').optional().isIn(['stripe', 'paypal', 'square']),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { invoiceId } = (req as any).params;
    const { processor } = (req as any).query;

    const link = await getPaymentLink(
      invoiceId,
      (processor as 'stripe' | 'paypal' | 'square') || 'stripe'
    );

    return res.json({
      data: link,
    });
  })
);

/**
 * POST /api/payment-processing/webhook/:processor
 * Process payment webhook from processor
 * Public endpoint (no auth, but should verify webhook signature)
 */
paymentProcessingRouter.post(
  '/webhook/:processor',
  [
    param('processor').isIn(['stripe', 'paypal', 'square']),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { processor } = (req as any).params;
    const signature = (req as any).headers?.['stripe-signature'] || 
                     (req as any).headers?.['x-paypal-signature'] || 
                     (req as any).headers?.['x-square-signature'] || 
                     undefined;

    const result = await processPaymentWebhook(
      processor as 'stripe' | 'paypal' | 'square',
      (req as any).body,
      signature as string | undefined
    );

    routeLogger.info('Payment webhook processed', {
      processor,
      processed: result.processed,
      invoiceId: result.invoiceId,
    });

    // Return 200 to acknowledge webhook receipt
    return res.status(200).json({
      processed: result.processed,
      invoiceId: result.invoiceId,
      amount: result.amount,
    });
  })
);

/**
 * GET /api/payment-processing/config/:processor
 * Get payment processor configuration
 * Requires authentication
 */
paymentProcessingRouter.get(
  '/config/:processor',
  authenticateApiKey,
  [
    param('processor').isIn(['stripe', 'paypal', 'square']),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { processor } = (req as any).params;

    // Only admins can view config
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'Only admins can view payment processor configuration',
        },
      });
    }

    const config = await getPaymentProcessorConfig(
      processor as 'stripe' | 'paypal' | 'square'
    );

    if (!config) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Payment processor not configured',
        },
      });
    }

    // Don't expose secret keys
    const safeConfig = {
      ...config,
      secretKey: config.secretKey ? '***' : undefined,
      webhookSecret: config.webhookSecret ? '***' : undefined,
    };

    return res.json({
      data: safeConfig,
    });
  })
);

export default paymentProcessingRouter;

