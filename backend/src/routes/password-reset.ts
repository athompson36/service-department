/**
 * Password Reset Routes
 * Handles password reset requests and token verification
 */

import { Router, Response } from 'express';
import { passwordResetService } from '../services/passwordResetService';
import { asyncHandler, ValidationError } from '../utils/errors';
import { validateEmail } from '../utils/validation';
import { logger } from '../utils/logger';
import { createRateLimiter } from '../middleware/rateLimit';

export const passwordResetRouter = Router();
const routeLogger = logger.withContext('PasswordResetRoute');

/**
 * POST /api/password-reset/request
 * Request a password reset
 * Rate limited to prevent abuse
 */
passwordResetRouter.post(
  '/request',
  createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 }), // 5 requests per hour
  asyncHandler(async (req, res: Response) => {
    routeLogger.debug('Password reset request received');

    const { email, resetUrl } = req.body;

    if (!email) {
      throw new ValidationError('Email is required');
    }

    if (!validateEmail(email)) {
      throw new ValidationError('Invalid email format');
    }

    const result = await passwordResetService.requestPasswordReset(email, resetUrl);

    if (result.success) {
      routeLogger.info('Password reset requested', { email });
      res.json({
        success: true,
        message: result.message,
        // Only include token in development
        ...(process.env.NODE_ENV === 'development' && result.token && {
          token: result.token,
        }),
      });
    } else {
      routeLogger.warn('Password reset request failed', { email, reason: result.message });
      res.status(400).json({
        success: false,
        error: {
          code: 'RESET_REQUEST_FAILED',
          message: result.message,
        },
      });
    }
  })
);

/**
 * POST /api/password-reset/verify
 * Verify a reset token
 */
passwordResetRouter.post(
  '/verify',
  asyncHandler(async (req, res: Response) => {
    routeLogger.debug('Password reset token verification requested');

    const { token, email } = req.body;

    if (!token) {
      throw new ValidationError('Token is required');
    }

    if (!email) {
      throw new ValidationError('Email is required');
    }

    if (!validateEmail(email)) {
      throw new ValidationError('Invalid email format');
    }

    const result = await passwordResetService.verifyResetToken(token, email);

    if (result.valid) {
      routeLogger.info('Password reset token verified', { email });
      res.json({
        success: true,
        message: result.message,
        valid: true,
      });
    } else {
      routeLogger.warn('Password reset token verification failed', { email });
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: result.message,
        },
        valid: false,
      });
    }
  })
);

/**
 * POST /api/password-reset/reset
 * Reset password with token
 */
passwordResetRouter.post(
  '/reset',
  createRateLimiter({ windowMs: 15 * 60 * 1000, max: 3 }), // 3 attempts per 15 minutes
  asyncHandler(async (req, res: Response) => {
    routeLogger.debug('Password reset requested');

    const { token, email, newPassword } = req.body;

    if (!token) {
      throw new ValidationError('Token is required');
    }

    if (!email) {
      throw new ValidationError('Email is required');
    }

    if (!newPassword) {
      throw new ValidationError('New password is required');
    }

    if (!validateEmail(email)) {
      throw new ValidationError('Invalid email format');
    }

    const result = await passwordResetService.resetPassword(token, email, newPassword);

    if (result.success) {
      routeLogger.info('Password reset completed', { email });
      res.json({
        success: true,
        message: result.message,
      });
    } else {
      routeLogger.warn('Password reset failed', { email, reason: result.message });
      res.status(400).json({
        success: false,
        error: {
          code: 'RESET_FAILED',
          message: result.message,
        },
      });
    }
  })
);

/**
 * POST /api/password-reset/validate-password
 * Validate password strength without resetting
 */
passwordResetRouter.post(
  '/validate-password',
  asyncHandler(async (req, res: Response) => {
    const { password } = req.body;

    if (!password) {
      throw new ValidationError('Password is required');
    }

    const validation = passwordResetService.validatePassword(password);

    res.json({
      valid: validation.valid,
      message: validation.message,
    });
  })
);

