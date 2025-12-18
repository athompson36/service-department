/**
 * Google Service Unit Tests
 */

import {
  initializeGoogleAuth,
  getAuthUrl,
  getTokensFromCode,
  getValidAccessToken,
  getPrimaryCalendarId,
  testCalendarSync,
  testGmailSend,
} from '../../services/googleService';

jest.mock('googleapis', () => ({
  google: {
    auth: {
      OAuth2: jest.fn(),
    },
    calendar: jest.fn(),
    gmail: jest.fn(),
  },
}));

describe('GoogleService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initializeGoogleAuth', () => {
    it('should initialize Google OAuth client', () => {
      const client = initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback'
      );

      expect(client).toBeDefined();
    });

    it('should initialize with refresh token', () => {
      const client = initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback',
        'test-refresh-token'
      );

      expect(client).toBeDefined();
    });
  });

  describe('getAuthUrl', () => {
    it('should generate authorization URL', () => {
      initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback'
      );

      const authUrl = getAuthUrl();

      expect(authUrl).toContain('accounts.google.com');
      expect(authUrl).toContain('client_id');
    });

    it('should throw error if not initialized', () => {
      // Reset by not initializing
      expect(() => getAuthUrl()).toThrow('Google OAuth not initialized');
    });
  });

  describe('getTokensFromCode', () => {
    it('should exchange code for tokens', async () => {
      initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback'
      );

      const { google } = require('googleapis');
      const mockOAuth2 = {
        getToken: jest.fn().mockResolvedValue({
          tokens: {
            access_token: 'test-access-token',
            refresh_token: 'test-refresh-token',
            expiry_date: Date.now() + 3600000,
          },
        }),
        setCredentials: jest.fn(),
      };

      google.auth.OAuth2.mockReturnValue(mockOAuth2);

      const result = await getTokensFromCode('test-code');

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });
  });

  describe('getValidAccessToken', () => {
    it('should get valid access token', async () => {
      initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback',
        'test-refresh-token'
      );

      const { google } = require('googleapis');
      const mockOAuth2 = {
        setCredentials: jest.fn(),
        getAccessToken: jest.fn().mockResolvedValue({
          token: 'test-access-token',
        }),
      };

      google.auth.OAuth2.mockReturnValue(mockOAuth2);

      const token = await getValidAccessToken();

      expect(token).toBe('test-access-token');
    });

    it('should throw error if no refresh token', async () => {
      initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback'
      );

      await expect(getValidAccessToken()).rejects.toThrow('No refresh token available');
    });
  });

  describe('getPrimaryCalendarId', () => {
    it('should get primary calendar ID', async () => {
      initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback',
        'test-refresh-token'
      );

      const { google } = require('googleapis');
      const mockCalendar = {
        calendarList: {
          get: jest.fn().mockResolvedValue({
            data: { id: 'primary' },
          }),
        },
      };

      google.calendar.mockReturnValue(mockCalendar);

      const calendarId = await getPrimaryCalendarId();

      expect(calendarId).toBe('primary');
    });
  });

  describe('testCalendarSync', () => {
    it('should test calendar sync', async () => {
      initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback',
        'test-refresh-token'
      );

      const { google } = require('googleapis');
      const mockCalendar = {
        events: {
          insert: jest.fn().mockResolvedValue({
            data: { id: 'event-123' },
          }),
        },
      };

      google.calendar.mockReturnValue(mockCalendar);

      const result = await testCalendarSync();

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('eventId');
    });
  });

  describe('testGmailSend', () => {
    it('should test Gmail send', async () => {
      initializeGoogleAuth(
        'test-client-id',
        'test-client-secret',
        'http://localhost:4000/callback',
        'test-refresh-token'
      );

      const { google } = require('googleapis');
      const mockGmail = {
        users: {
          messages: {
            send: jest.fn().mockResolvedValue({
              data: { id: 'msg-123' },
            }),
          },
        },
      };

      google.gmail.mockReturnValue(mockGmail);

      const result = await testGmailSend('test@example.com');

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('messageId');
    });
  });
});

