/**
 * OAuth Helper Utilities
 * Provides common OAuth flow utilities for external integrations
 */

import { logger } from './logger';
import { retry } from './retry';
import { callServiceWithDegradation } from './gracefulDegradation';

const oauthLogger = logger.withContext('OAuthHelper');

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scope: string[];
  authUrl: string;
  tokenUrl: string;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  tokenType?: string;
}

/**
 * Generate OAuth authorization URL
 */
export function generateAuthUrl(config: OAuthConfig, state?: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: config.scope.join(' '),
  });

  if (state) {
    params.append('state', state);
  }

  return `${config.authUrl}?${params.toString()}`;
}

/**
 * Exchange authorization code for tokens
 */
export async function exchangeCodeForTokens(
  code: string,
  config: OAuthConfig
): Promise<OAuthTokens> {
  return callServiceWithDegradation(
    async () => {
      const response = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: config.redirectUri,
          client_id: config.clientId,
          client_secret: config.clientSecret,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Token exchange failed: ${error}`);
      }

      const data = await response.json();
      
      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
        tokenType: data.token_type,
      };
    },
    {
      serviceName: 'OAuth',
      operation: 'exchangeCodeForTokens',
      retryOptions: {
        maxAttempts: 3,
        initialDelay: 1000,
      },
    }
  );
}

/**
 * Refresh OAuth access token
 */
export async function refreshAccessToken(
  refreshToken: string,
  config: OAuthConfig
): Promise<OAuthTokens> {
  return callServiceWithDegradation(
    async () => {
      const response = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          client_id: config.clientId,
          client_secret: config.clientSecret,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Token refresh failed: ${error}`);
      }

      const data = await response.json();
      
      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || refreshToken, // Some providers don't return new refresh token
        expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
        tokenType: data.token_type,
      };
    },
    {
      serviceName: 'OAuth',
      operation: 'refreshAccessToken',
      retryOptions: {
        maxAttempts: 3,
        initialDelay: 1000,
      },
    }
  );
}

/**
 * Check if token is expired
 */
export function isTokenExpired(tokens: OAuthTokens, bufferSeconds: number = 60): boolean {
  if (!tokens.expiresAt) {
    return false; // No expiration info, assume valid
  }
  return Date.now() >= tokens.expiresAt - bufferSeconds * 1000;
}

/**
 * Get valid access token (refresh if needed)
 */
export async function getValidAccessToken(
  tokens: OAuthTokens,
  config: OAuthConfig
): Promise<string> {
  if (!isTokenExpired(tokens) && tokens.accessToken) {
    return tokens.accessToken;
  }

  if (!tokens.refreshToken) {
    throw new Error('Token expired and no refresh token available');
  }

  oauthLogger.info('Refreshing expired access token');
  const newTokens = await refreshAccessToken(tokens.refreshToken, config);
  
  return newTokens.accessToken;
}

/**
 * Store OAuth tokens securely
 */
export async function storeOAuthTokens(
  service: string,
  tokens: OAuthTokens
): Promise<void> {
  // In production, use secure storage (e.g., encrypted database field)
  // For now, we'll use environment variables or database
  const key = `OAUTH_${service.toUpperCase()}_TOKENS`;
  
  // Store in process.env for now (in production, use database)
  process.env[`${key}_ACCESS`] = tokens.accessToken;
  if (tokens.refreshToken) {
    process.env[`${key}_REFRESH`] = tokens.refreshToken;
  }
  if (tokens.expiresAt) {
    process.env[`${key}_EXPIRES`] = tokens.expiresAt.toString();
  }
  
  oauthLogger.debug(`Stored OAuth tokens for ${service}`);
}

/**
 * Retrieve OAuth tokens
 */
export async function retrieveOAuthTokens(service: string): Promise<OAuthTokens | null> {
  const key = `OAUTH_${service.toUpperCase()}_TOKENS`;
  
  const accessToken = process.env[`${key}_ACCESS`];
  const refreshToken = process.env[`${key}_REFRESH`];
  const expiresAt = process.env[`${key}_EXPIRES`];
  
  if (!accessToken) {
    return null;
  }
  
  return {
    accessToken,
    refreshToken,
    expiresAt: expiresAt ? parseInt(expiresAt, 10) : undefined,
  };
}

