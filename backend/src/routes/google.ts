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

// OAuth callback route - no auth required
googleRouter.get('/callback', async (req: Request, res: Response) => {
  try {
    const { code, error } = req.query;

    if (error) {
      return res.status(400).send(`
        <html>
          <body style="font-family: Arial; padding: 40px; text-align: center;">
            <h1 style="color: red;">❌ Authorization Failed</h1>
            <p>Error: ${error}</p>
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

    // Initialize with credentials from env or hardcoded
    const clientId = env.googleClientId || '300572115166-qgoubkrecrlmgd38c84a9alcmqnip139.apps.googleusercontent.com';
    const clientSecret = env.googleClientSecret || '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';
    const redirectUri = env.googleRedirectUri || 'http://localhost:4000/api/google/callback';

    initializeGoogleAuth(clientId, clientSecret, redirectUri);

    try {
      const tokens = await getTokensFromCode(code as string);
      
      // Save to .env
      const envPath = path.join(__dirname, '..', '..', '.env');
      let envContent = '';
      if (fs.existsSync(envPath)) {
        envContent = fs.readFileSync(envPath, 'utf8');
      }

      // Remove existing Google entries
      envContent = envContent.split('\n')
        .filter(line => !line.startsWith('GOOGLE_'))
        .join('\n');

      // Add new entries
      envContent += `\n# Google OAuth\n`;
      envContent += `GOOGLE_CLIENT_ID=${clientId}\n`;
      envContent += `GOOGLE_CLIENT_SECRET=${clientSecret}\n`;
      envContent += `GOOGLE_REDIRECT_URI=${redirectUri}\n`;
      envContent += `GOOGLE_REFRESH_TOKEN=${tokens.refreshToken}\n`;
      envContent += `GOOGLE_CALENDAR_ID=primary\n`;

      fs.writeFileSync(envPath, envContent);

      // Test the integration
      let testResults = '';
      try {
        const calendarTest = await testCalendarSync();
        testResults += calendarTest.success 
          ? `✅ Calendar sync: PASSED (Event ID: ${calendarTest.eventId})\n`
          : `❌ Calendar sync: FAILED (${calendarTest.error})\n`;

        const emailTest = await testGmailSend('sd.os.system@gmail.com');
        testResults += emailTest.success
          ? `✅ Email send: PASSED (Message ID: ${emailTest.messageId})\n`
          : `❌ Email send: FAILED (${emailTest.error})\n`;
      } catch (testError: any) {
        testResults += `⚠️ Tests failed: ${testError.message}\n`;
      }

      return res.send(`
        <html>
          <body style="font-family: Arial; padding: 40px; max-width: 600px; margin: 0 auto;">
            <h1 style="color: green;">✅ Google OAuth Setup Complete!</h1>
            <p>Credentials have been saved to .env file.</p>
            <h2>Test Results:</h2>
            <pre style="background: #f5f5f5; padding: 15px; border-radius: 5px;">${testResults}</pre>
            <h2>Refresh Token:</h2>
            <pre style="background: #f5f5f5; padding: 15px; border-radius: 5px; word-break: break-all;">${tokens.refreshToken}</pre>
            <p><strong>You can close this window.</strong></p>
            <p>The system will now automatically sync jobs to Google Calendar when scheduled.</p>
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

