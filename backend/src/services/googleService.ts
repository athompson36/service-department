/**
 * Google Services
 * Handles Google OAuth, Calendar, and Gmail integration
 */

import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';

// Google OAuth2 Client
let oauth2Client: OAuth2Client | null = null;
let refreshToken: string | null = null;

// Initialize from environment if available
if (env.googleClientId && env.googleClientSecret && env.googleRefreshToken) {
  initializeGoogleAuth(
    env.googleClientId,
    env.googleClientSecret,
    env.googleRedirectUri,
    env.googleRefreshToken
  );
}

/**
 * Initialize Google OAuth2 client with credentials
 */
export function initializeGoogleAuth(
  clientId: string,
  clientSecret: string,
  redirectUri: string,
  storedRefreshToken?: string
): OAuth2Client {
  oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    redirectUri
  );

  if (storedRefreshToken) {
    refreshToken = storedRefreshToken;
    oauth2Client.setCredentials({
      refresh_token: storedRefreshToken,
    });
  }

  return oauth2Client;
}

/**
 * Get authorization URL for OAuth flow
 */
export function getAuthUrl(): string {
  if (!oauth2Client) {
    throw new Error('Google OAuth not initialized. Call initializeGoogleAuth first.');
  }

  const scopes = [
    'https://www.googleapis.com/auth/calendar',
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.compose',
  ];

  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent', // Force consent to get refresh token
  });
}

/**
 * Exchange authorization code for tokens
 */
export async function getTokensFromCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiryDate?: number;
}> {
  if (!oauth2Client) {
    throw new Error('Google OAuth not initialized');
  }

  const { tokens } = await oauth2Client.getToken(code);
  
  if (!tokens.access_token || !tokens.refresh_token) {
    throw new Error('Failed to get tokens from authorization code');
  }

  refreshToken = tokens.refresh_token;
  oauth2Client.setCredentials(tokens);

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiryDate: tokens.expiry_date || undefined,
  };
}

/**
 * Get valid access token (refreshes if needed)
 */
export async function getValidAccessToken(): Promise<string> {
  if (!oauth2Client) {
    throw new Error('Google OAuth not initialized');
  }

  if (!refreshToken) {
    throw new Error('No refresh token available. Please re-authenticate.');
  }

  // Set credentials with refresh token
  oauth2Client.setCredentials({
    refresh_token: refreshToken,
  });

  // This will automatically refresh if needed
  const accessToken = await oauth2Client.getAccessToken();
  
  if (!accessToken.token) {
    throw new Error('Failed to get access token');
  }

  return accessToken.token;
}

/**
 * Get authenticated calendar client
 */
export async function getCalendarClient(): Promise<any> {
  const accessToken = await getValidAccessToken();
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return google.calendar({ version: 'v3', auth });
}

/**
 * Get authenticated Gmail client
 */
export async function getGmailClient(): Promise<any> {
  const accessToken = await getValidAccessToken();
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return google.gmail({ version: 'v1', auth });
}

/**
 * Get primary calendar ID (usually the user's email)
 */
export async function getPrimaryCalendarId(): Promise<string> {
  const calendar = await getCalendarClient();
  const response = await calendar.calendarList.list();
  const primaryCalendar = response.data.items?.find((cal: any) => cal.primary);
  return primaryCalendar?.id || 'primary';
}

/**
 * Test calendar sync - create a test event
 */
export async function testCalendarSync(): Promise<{
  success: boolean;
  eventId?: string;
  htmlLink?: string;
  error?: string;
}> {
  try {
    const calendar = await getCalendarClient();
    const calendarId = await getPrimaryCalendarId();

    const testEvent = {
      summary: 'Test Event - Service Department OS',
      description: 'This is a test event to verify Google Calendar sync is working.',
      start: {
        dateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1 hour from now
        timeZone: 'America/New_York',
      },
      end: {
        dateTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
        timeZone: 'America/New_York',
      },
      location: 'Test Location',
    };

    const response = await calendar.events.insert({
      calendarId,
      requestBody: testEvent,
    });

    return {
      success: true,
      eventId: response.data.id || undefined,
      htmlLink: response.data.htmlLink || undefined,
    };
  } catch (error: any) {
    console.error('Calendar sync test failed:', error);
    return {
      success: false,
      error: error.message || 'Unknown error',
    };
  }
}

/**
 * Test Gmail send - send a test email
 */
export async function testGmailSend(to: string): Promise<{
  success: boolean;
  messageId?: string;
  error?: string;
}> {
  try {
    const gmail = await getGmailClient();
    const from = 'sd.os.system@gmail.com';

    const emailContent = [
      'From: ' + from,
      'To: ' + to,
      'Subject: Test Email - Service Department OS',
      'Content-Type: text/plain; charset=utf-8',
      '',
      'This is a test email to verify Gmail integration is working.',
      '',
      'Sent from The Service Department OS backend.',
    ].join('\n');

    const encodedMessage = Buffer.from(emailContent)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage,
      },
    });

    return {
      success: true,
      messageId: response.data.id || undefined,
    };
  } catch (error: any) {
    console.error('Gmail send test failed:', error);
    return {
      success: false,
      error: error.message || 'Unknown error',
    };
  }
}

