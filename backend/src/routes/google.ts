/**
 * Google Services Routes
 * Handles Google OAuth, Calendar, and Gmail configuration
 */

import { Router, Request, Response } from 'express';
import {
  initializeGoogleAuth,
  getAuthUrl,
  getTokensFromCode,
  getValidAccessToken,
  getPrimaryCalendarId,
  testCalendarSync,
  testGmailSend,
} from '../services/googleService';
import { authenticateApiKey, requireAdmin } from '../middleware/auth';

export const googleRouter = Router();

// All routes require authentication and admin role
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

