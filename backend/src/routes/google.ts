/**
 * Google Services Routes
 * Handles Google OAuth, Calendar, and Gmail configuration
 */

import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  initializeGoogleAuth,
  getAuthUrl,
  getTokensFromCode,
  getValidAccessToken,
  getPrimaryCalendarId,
  testCalendarSync,
  testGmailSend,
} from '../services/googleService';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { env } from '../config/env';
import { sanitizeString, validateEmail } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';

export const googleRouter = Router();
const routeLogger = logger.withContext('GoogleRoute');

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// OAuth callback route - no auth required
googleRouter.get('/callback', async (req: Request, res: Response) => {
  try {
    const { code, error } = req.query;

    if (error) {
      return res.status(400).send(`
        <html>
          <body style="font-family: Arial; padding: 40px; text-align: center;">
            <h1 style="color: red;">Authorization Failed</h1>
            <p>Error: ${escapeHtml(error)}</p>
            <p>You can close this window.</p>
          </body>
        </html>
      `);
    }

    if (!code) {
      return res.status(400).send(`
        <html>
          <body style="font-family: Arial; padding: 40px; text-align: center;">
            <h1>⚠️ No Authorization Code</h1>
            <p>No code parameter found in the callback URL.</p>
            <p>You can close this window.</p>
          </body>
        </html>
      `);
    }

    // Require Google OAuth credentials exclusively from environment configuration
    const clientId = env.googleClientId || process.env.GOOGLE_CLIENT_ID;
    const clientSecret = env.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = env.googleRedirectUri || process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/google/callback';

    if (!clientId || !clientSecret) {
      routeLogger.error('Google OAuth credentials are not configured in environment');
      return res.status(503).send(`
        <html>
          <body style="font-family: Arial; padding: 40px; text-align: center;">
            <h1>Google OAuth Not Configured</h1>
            <p>Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server before authorizing.</p>
          </body>
        </html>
      `);
    }

    initializeGoogleAuth(clientId, clientSecret, redirectUri);

    try {
      const tokens = await getTokensFromCode(code as string);
      routeLogger.info('Google OAuth tokens obtained (configure GOOGLE_REFRESH_TOKEN securely via secret manager)', {
        hasRefreshToken: !!tokens.refreshToken,
      });

      return res.send(`
        <html>
          <body style="font-family: Arial; padding: 40px; max-width: 600px; margin: 0 auto;">
            <h1 style="color: green;">Google OAuth Authorization Received</h1>
            <p>Authorization succeeded. Store your OAuth credentials in your secret manager; this endpoint does not expose tokens in HTML or overwrite server files.</p>
            <p><strong>You can close this window.</strong></p>
          </body>
        </html>
      `);
    } catch (error: any) {
      return res.status(500).send(`
        <html>
          <body style="font-family: Arial; padding: 40px; text-align: center;">
            <h1 style="color: red;">❌ Error</h1>
            <p>${error.message}</p>
            <p>You can close this window.</p>
          </body>
        </html>
      `);
    }
  } catch (error: any) {
    return res.status(500).send(`
      <html>
        <body style="font-family: Arial; padding: 40px; text-align: center;">
          <h1 style="color: red;">❌ Fatal Error</h1>
          <p>${error.message}</p>
          <p>You can close this window.</p>
        </body>
      </html>
    `);
  }
});

// All other routes require authentication and admin role
googleRouter.use(authenticateApiKey);
googleRouter.use(requireAdmin);

/**
 * POST /api/google/initialize
 * Initialize Google OAuth with client credentials
 */
googleRouter.post('/initialize', asyncHandler(async (req: Request, res: Response) => {
  const { clientId, clientSecret, redirectUri, refreshToken } = req.body;
  
  routeLogger.debug('Initializing Google OAuth');

  if (!clientId || !clientSecret || !redirectUri) {
    throw new ValidationError('clientId, clientSecret, and redirectUri are required');
  }

  // Sanitize inputs
  const sanitizedClientId = sanitizeString(clientId, 500);
  const sanitizedClientSecret = sanitizeString(clientSecret, 500);
  const sanitizedRedirectUri = sanitizeString(redirectUri, 500);
  const sanitizedRefreshToken = refreshToken ? sanitizeString(refreshToken, 500) : undefined;

  initializeGoogleAuth(sanitizedClientId, sanitizedClientSecret, sanitizedRedirectUri, sanitizedRefreshToken);

  routeLogger.info('Google OAuth initialized successfully');
  res.json({
    message: 'Google OAuth initialized successfully',
    hasRefreshToken: !!sanitizedRefreshToken,
  });
}));

/**
 * GET /api/google/auth-url
 * Get authorization URL for OAuth flow
 */
googleRouter.get('/auth-url', asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Getting Google auth URL');
  
  const authUrl = getAuthUrl();
  
  routeLogger.info('Google auth URL retrieved');
  res.json({
    data: {
      authUrl,
    },
  });
}));

/**
 * POST /api/google/tokens
 * Exchange authorization code for tokens
 */
googleRouter.post('/tokens', asyncHandler(async (req: Request, res: Response) => {
  const { code } = req.body;
  
  routeLogger.debug('Exchanging authorization code for tokens');

  if (!code) {
    throw new ValidationError('Authorization code is required');
  }

  // Sanitize code
  const sanitizedCode = sanitizeString(code, 500);

  const tokens = await getTokensFromCode(sanitizedCode);

  routeLogger.info('Tokens retrieved successfully');
  res.json({
    data: tokens,
    message: 'Tokens retrieved successfully. Save the refreshToken securely.',
  });
}));

/**
 * GET /api/google/access-token
 * Get current valid access token
 */
googleRouter.get('/access-token', asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Getting Google access token');
  
  const accessToken = await getValidAccessToken();
  
  routeLogger.info('Google access token retrieved');
  res.json({
    data: {
      accessToken,
    },
  });
}));

/**
 * GET /api/google/calendar-id
 * Get primary calendar ID
 */
googleRouter.get('/calendar-id', asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Getting primary calendar ID');
  
  const calendarId = await getPrimaryCalendarId();
  
  routeLogger.info('Primary calendar ID retrieved');
  res.json({
    data: {
      calendarId,
    },
  });
}));

/**
 * POST /api/google/test/calendar
 * Test calendar sync by creating a test event
 */
googleRouter.post('/test/calendar', asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Testing calendar sync');
  
  const result = await testCalendarSync();
  
  if (result.success) {
    routeLogger.info('Calendar sync test successful', { eventId: result.eventId });
    res.json({
      data: result,
      message: 'Calendar sync test successful',
    });
  } else {
    routeLogger.warn('Calendar sync test failed', { error: result.error });
    throw new ValidationError(result.error || 'Calendar sync test failed');
  }
}));

/**
 * POST /api/google/test/email
 * Test Gmail send by sending a test email
 */
googleRouter.post('/test/email', asyncHandler(async (req: Request, res: Response) => {
  const { to } = req.body;
  
  routeLogger.debug('Testing Gmail send', { to });

  if (!to) {
    throw new ValidationError('Email address (to) is required');
  }

  // Validate email format
  if (!validateEmail(to)) {
    throw new ValidationError('Invalid email address format');
  }

  // Sanitize email
  const sanitizedTo = sanitizeString(to, 255).toLowerCase();

  const result = await testGmailSend(sanitizedTo);
  
  if (result.success) {
    routeLogger.info('Email test successful', { messageId: result.messageId });
    res.json({
      data: result,
      message: 'Email test successful',
    });
  } else {
    routeLogger.warn('Email test failed', { error: result.error });
    throw new ValidationError(result.error || 'Email test failed');
  }
}));

