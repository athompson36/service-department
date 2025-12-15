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

export const googleRouter = Router();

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
googleRouter.post('/initialize', async (req: Request, res: Response) => {
  try {
    const { clientId, clientSecret, redirectUri, refreshToken } = req.body;

    if (!clientId || !clientSecret || !redirectUri) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'clientId, clientSecret, and redirectUri are required',
        },
      });
    }

    initializeGoogleAuth(clientId, clientSecret, redirectUri, refreshToken);

    res.json({
      message: 'Google OAuth initialized successfully',
      hasRefreshToken: !!refreshToken,
    });
  } catch (error: any) {
    console.error('Error initializing Google OAuth:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to initialize Google OAuth',
      },
    });
  }
});

/**
 * GET /api/google/auth-url
 * Get authorization URL for OAuth flow
 */
googleRouter.get('/auth-url', async (req: Request, res: Response) => {
  try {
    const authUrl = getAuthUrl();
    res.json({
      data: {
        authUrl,
      },
    });
  } catch (error: any) {
    console.error('Error getting auth URL:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to get authorization URL',
      },
    });
  }
});

/**
 * POST /api/google/tokens
 * Exchange authorization code for tokens
 */
googleRouter.post('/tokens', async (req: Request, res: Response) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Authorization code is required',
        },
      },
      );
    }

    const tokens = await getTokensFromCode(code);

    res.json({
      data: tokens,
      message: 'Tokens retrieved successfully. Save the refreshToken securely.',
    });
  } catch (error: any) {
    console.error('Error getting tokens:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to exchange code for tokens',
      },
    });
  }
});

/**
 * GET /api/google/access-token
 * Get current valid access token
 */
googleRouter.get('/access-token', async (req: Request, res: Response) => {
  try {
    const accessToken = await getValidAccessToken();
    res.json({
      data: {
        accessToken,
      },
    });
  } catch (error: any) {
    console.error('Error getting access token:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to get access token',
      },
    });
  }
});

/**
 * GET /api/google/calendar-id
 * Get primary calendar ID
 */
googleRouter.get('/calendar-id', async (req: Request, res: Response) => {
  try {
    const calendarId = await getPrimaryCalendarId();
    res.json({
      data: {
        calendarId,
      },
    });
  } catch (error: any) {
    console.error('Error getting calendar ID:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to get calendar ID',
      },
    });
  }
});

/**
 * POST /api/google/test/calendar
 * Test calendar sync by creating a test event
 */
googleRouter.post('/test/calendar', async (req: Request, res: Response) => {
  try {
    const result = await testCalendarSync();
    
    if (result.success) {
      res.json({
        data: result,
        message: 'Calendar sync test successful',
      });
    } else {
      res.status(500).json({
        error: {
          code: 'TEST_FAILED',
          message: result.error || 'Calendar sync test failed',
        },
      });
    }
  } catch (error: any) {
    console.error('Error testing calendar sync:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to test calendar sync',
      },
    });
  }
});

/**
 * POST /api/google/test/email
 * Test Gmail send by sending a test email
 */
googleRouter.post('/test/email', async (req: Request, res: Response) => {
  try {
    const { to } = req.body;

    if (!to) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Email address (to) is required',
        },
      });
    }

    const result = await testGmailSend(to);
    
    if (result.success) {
      res.json({
        data: result,
        message: 'Email test successful',
      });
    } else {
      res.status(500).json({
        error: {
          code: 'TEST_FAILED',
          message: result.error || 'Email test failed',
        },
      });
    }
  } catch (error: any) {
    console.error('Error testing email:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to test email',
      },
    });
  }
});

