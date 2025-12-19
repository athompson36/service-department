/**
 * Notifications Routes
 * API endpoints for notifications
 */

import { Router, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { asyncHandler, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  getUserNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  sendNotification,
  getUserNotificationPreferences,
} from '../services/unifiedNotificationService';
import { validateId } from '../utils/validation';

const notificationsRouter = Router();
const routeLogger = logger.withContext('NotificationsRoutes');

// All routes require authentication
notificationsRouter.use(authenticateApiKey);

/**
 * GET /api/notifications
 * Get user notifications
 */
notificationsRouter.get('/', asyncHandler(async (req: any, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    throw new ValidationError('User ID required');
  }

  const { unreadOnly, limit, offset } = req.query;

  routeLogger.debug('Getting user notifications', { userId, unreadOnly, limit, offset });

  const notifications = await getUserNotifications(userId, {
    unreadOnly: unreadOnly === 'true',
    limit: limit ? parseInt(limit as string) : undefined,
    offset: offset ? parseInt(offset as string) : undefined,
  });

  res.json({
    success: true,
    data: notifications,
  });
}));

/**
 * GET /api/notifications/unread-count
 * Get unread notification count
 */
notificationsRouter.get('/unread-count', asyncHandler(async (req: any, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    throw new ValidationError('User ID required');
  }

  const count = await getUnreadNotificationCount(userId);

  res.json({
    success: true,
    data: { count },
  });
}));

/**
 * POST /api/notifications/:id/read
 * Mark notification as read
 */
notificationsRouter.post('/:id/read', asyncHandler(async (req: any, res: Response) => {
  const { id } = req.params;
  const userId = req.user?.id;

  if (!validateId(id)) {
    throw new ValidationError('Invalid notification ID format');
  }

  if (!userId) {
    throw new ValidationError('User ID required');
  }

  routeLogger.debug('Marking notification as read', { notificationId: id, userId });

  await markNotificationAsRead(id, userId);

  res.json({
    success: true,
    message: 'Notification marked as read',
  });
}));

/**
 * GET /api/notifications/preferences
 * Get user notification preferences
 */
notificationsRouter.get('/preferences', asyncHandler(async (req: any, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    throw new ValidationError('User ID required');
  }

  const preferences = await getUserNotificationPreferences(userId);

  res.json({
    success: true,
    data: preferences,
  });
}));

/**
 * POST /api/notifications/preferences
 * Update user notification preferences
 */
notificationsRouter.post('/preferences', asyncHandler(async (req: any, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    throw new ValidationError('User ID required');
  }

  const { email, sms, push, inApp } = req.body;

  const preferences = {
    email: email !== undefined ? Boolean(email) : true,
    sms: sms !== undefined ? Boolean(sms) : true,
    push: push !== undefined ? Boolean(push) : true,
    inApp: inApp !== undefined ? Boolean(inApp) : true,
  };

  // Update user preferences
  const { prisma } = require('../lib/prisma');
  await prisma.user.update({
    where: { id: userId },
    data: {
      notificationPreferences: preferences,
    },
  });

  routeLogger.info('Notification preferences updated', { userId, preferences });

  res.json({
    success: true,
    data: preferences,
  });
}));

export default notificationsRouter;

