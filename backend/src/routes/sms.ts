/**
 * SMS Routes
 * API endpoints for SMS functionality
 */

import { Router, Request, Response } from 'express';
import { sendSMS } from '../services/smsService';
import {
  createSMSTemplate,
  getSMSTemplate,
  sendSMSWithTemplate,
  trackSMSDelivery,
  getSMSDeliveryStatus,
  handleSMSOptOut,
  isOptedOut,
} from '../services/smsTemplateService';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { validateId, sanitizeString, validatePhone } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, NotFoundError, ValidationError } from '../utils/errors';

export const smsRouter = Router();
const routeLogger = logger.withContext('SMSRoute');

// All routes require authentication
smsRouter.use(authenticateApiKey);

/**
 * POST /api/sms/send
 * Send SMS
 */
smsRouter.post('/send', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { to, message } = (req as any).body;

  if (!to || !message) {
    throw new ValidationError('to and message are required');
  }

  if (!validatePhone(to)) {
    throw new ValidationError('Invalid phone number format');
  }

  // Check opt-out status
  const optedOut = await isOptedOut(to);
  if (optedOut) {
    throw new ValidationError('Phone number has opted out of SMS');
  }

  const sanitizedMessage = sanitizeString(message, 1600); // SMS max length

  const result = await sendSMS(to, sanitizedMessage);

  routeLogger.info(`SMS sent: ${result.messageSid}`);
  res.json({
    success: true,
    data: {
      messageId: result.messageSid,
      status: 'sent',
    },
  });
}));

/**
 * POST /api/sms/templates
 * Create SMS template
 */
smsRouter.post('/templates', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { name, type, message, variables, isActive } = (req as any).body;

  if (!name || !type || !message) {
    throw new ValidationError('name, type, and message are required');
  }

  const template = await createSMSTemplate({
    name: sanitizeString(name, 255),
    type,
    message: sanitizeString(message, 1600),
    variables,
    isActive: isActive !== false,
  });

  res.json({
    success: true,
    data: template,
  });
}));

/**
 * GET /api/sms/templates/:id
 * Get SMS template
 */
smsRouter.get('/templates/:id', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;

  if (!validateId(id)) {
    throw new ValidationError('Invalid template ID');
  }

  const template = await getSMSTemplate(id);

  if (!template) {
    throw new NotFoundError('SMS template', id);
  }

  res.json({
    success: true,
    data: template,
  });
}));

/**
 * POST /api/sms/send-template
 * Send SMS using template
 */
smsRouter.post('/send-template', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { templateId, to, variables } = (req as any).body;

  if (!templateId || !to) {
    throw new ValidationError('templateId and to are required');
  }

  if (!validatePhone(to)) {
    throw new ValidationError('Invalid phone number format');
  }

  // Check opt-out status
  const optedOut = await isOptedOut(to);
  if (optedOut) {
    throw new ValidationError('Phone number has opted out of SMS');
  }

  const result = await sendSMSWithTemplate(templateId, to, variables || {});

  if (!result.success) {
    throw new ValidationError(result.error || 'Failed to send SMS');
  }

  res.json({
    success: true,
    data: {
      messageId: result.messageId,
      status: 'sent',
    },
  });
}));

/**
 * GET /api/sms/delivery/:messageId
 * Get SMS delivery status
 */
smsRouter.get('/delivery/:messageId', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { messageId } = (req as any).params;

  const status = await getSMSDeliveryStatus(messageId);

  if (!status) {
    throw new NotFoundError('SMS message', messageId);
  }

  res.json({
    success: true,
    data: status,
  });
}));

/**
 * POST /api/sms/opt-out
 * Handle SMS opt-out
 */
smsRouter.post('/opt-out', asyncHandler(async (req: Request, res: Response) => {
  const { phoneNumber, reason } = (req as any).body;

  if (!phoneNumber) {
    throw new ValidationError('phoneNumber is required');
  }

  if (!validatePhone(phoneNumber)) {
    throw new ValidationError('Invalid phone number format');
  }

  await handleSMSOptOut(phoneNumber, reason);

  res.json({
    success: true,
    message: 'Opt-out processed',
  });
}));

/**
 * POST /api/sms/webhook/delivery
 * Webhook for SMS delivery status updates
 */
smsRouter.post('/webhook/delivery', asyncHandler(async (req: Request, res: Response) => {
  const { messageId, status, deliveredAt, failedAt, failureReason, cost } = (req as any).body;

  if (!messageId || !status) {
    throw new ValidationError('messageId and status are required');
  }

  await trackSMSDelivery(messageId, status, {
    deliveredAt: deliveredAt ? new Date(deliveredAt) : undefined,
    failedAt: failedAt ? new Date(failedAt) : undefined,
    failureReason,
    cost,
  });

  res.json({
    success: true,
    message: 'Delivery status updated',
  });
}));

