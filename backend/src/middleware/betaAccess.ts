/**
 * FS-Tech Closed Beta Access Middleware
 *
 * Fail-closed gate integrating Service Department with the FS-Tech Beta Access
 * System (https://fs-tech.io / internal http://fs-tech-website:4100).
 *
 * Active when BETA_ACCESS_ENABLED=true.
 * - Verifies FS-Tech session tokens (HttpOnly cookie, X-FSTech-Token header, or
 *   Bearer token) live against fs-tech-website's GET /api/v1/auth/me.
 * - Enforces active FS-Tech account + Beta/Admin eligibility (fail-closed).
 * - Maps verified FS-Tech beta users into a real PostgreSQL User + ApiKey row
 *   so all downstream Service Department RBAC, audit logs, and JWT auth work
 *   seamlessly during testing.
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { generateApiKey, hashApiKey } from './auth';
import { logger } from '../utils/logger';

const betaLog = logger.withContext('BetaAccess');

export interface BetaUserInfo {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: string;
  accountStatus: string;
  betaStatus: string;
  betaChannel: string;
}

export interface BetaMappedAppUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'staff';
  apiKeyId: string | null;
}

export interface BetaAccessRequest extends Request {
  betaUser?: BetaUserInfo;
  betaToken?: string;
  betaAppUser?: BetaMappedAppUser;
}

export function isBetaAccessEnabled(): boolean {
  const val = (process.env.BETA_ACCESS_ENABLED || '').trim().toLowerCase();
  return val === 'true' || val === '1' || val === 'yes';
}

export function getBetaAccessConfig() {
  return {
    enabled: isBetaAccessEnabled(),
    apiUrl: (process.env.BETA_ACCESS_API_URL || 'http://fs-tech-website:4100').replace(/\/+$/, ''),
    publicPortalUrl: (process.env.BETA_ACCESS_PUBLIC_URL || 'https://fs-tech.io').replace(/\/+$/, ''),
    cookieName: (process.env.BETA_ACCESS_COOKIE_NAME || 'sd_fstech_session').trim(),
    requireActiveBeta: (process.env.BETA_ACCESS_REQUIRE_ACTIVE_BETA || 'true').toLowerCase() !== 'false',
    defaultAppRole: (process.env.BETA_ACCESS_DEFAULT_APP_ROLE || 'admin').toLowerCase() === 'staff' ? 'staff' : 'admin',
    cacheTtlMs: Math.max(5000, Number(process.env.BETA_ACCESS_CACHE_TTL_MS || 30000)),
  } as const;
}

interface VerifiedSessionCacheEntry {
  user: BetaUserInfo;
  licenses: any[];
  expiresAt: number;
}

// Positive-only short-lived cache keyed by SHA-256(token); failures are NEVER cached (fail-closed)
const verifiedSessionCache = new Map<string, VerifiedSessionCacheEntry>();

function hashTokenKey(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function invalidateBetaSessionCache(token?: string | null): void {
  if (!token) return;
  verifiedSessionCache.delete(hashTokenKey(token));
}

export function clearBetaSessionCache(): void {
  verifiedSessionCache.clear();
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function extractBetaSessionToken(req: Request): string | null {
  const cfg = getBetaAccessConfig();

  // 1. Explicit X-FSTech-Token header (desktop/mobile/API clients)
  const headerToken = req.headers['x-fstech-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }

  // 2. HttpOnly session cookie
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[cfg.cookieName]) {
    return cookies[cfg.cookieName];
  }

  // 3. Authorization: Bearer <fstech-token> if not a Service Dept API key (tsd_) or 3-segment JWT
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice(7).trim();
    const isServiceApiKey = candidate.startsWith('tsd_');
    const isJwt = candidate.split('.').length === 3;
    if (candidate && !isServiceApiKey && !isJwt) {
      return candidate;
    }
  }

  return null;
}

export function isUserEligibleForBetaAccess(user: BetaUserInfo, licenses: any[] = []): boolean {
  if (!user || user.accountStatus === 'suspended') {
    return false;
  }

  const cfg = getBetaAccessConfig();
  if (!cfg.requireActiveBeta) {
    return true;
  }

  if (user.role === 'admin' || user.role === 'admin_readonly') {
    return true;
  }

  if (user.betaStatus === 'active') {
    return true;
  }

  const hasLicense = Array.isArray(licenses)
    && licenses.some(
      (lic) =>
        lic &&
        lic.status === 'active' &&
        (lic.productId === 'service-department' || lic.product_id === 'service-department')
    );

  return hasLicense;
}

export async function verifyFSTechSessionToken(
  token: string,
  options: { bypassCache?: boolean } = {}
): Promise<{ valid: boolean; user?: BetaUserInfo; licenses?: any[]; reason?: string }> {
  if (!token || token.length < 12 || token.length > 512) {
    return { valid: false, reason: 'invalid_token_format' };
  }

  const cfg = getBetaAccessConfig();
  const cacheKey = hashTokenKey(token);

  if (!options.bypassCache) {
    const cached = verifiedSessionCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { valid: true, user: cached.user, licenses: cached.licenses };
    }
    if (cached) {
      verifiedSessionCache.delete(cacheKey);
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const resp = await fetch(`${cfg.apiUrl}/api/v1/auth/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!resp.ok) {
      verifiedSessionCache.delete(cacheKey);
      return { valid: false, reason: resp.status === 401 ? 'unauthorized' : `upstream_${resp.status}` };
    }

    const payload = (await resp.json()) as any;
    const user: BetaUserInfo | undefined = payload?.user;
    const licenses: any[] = Array.isArray(payload?.licenses) ? payload.licenses : [];

    if (!user || !user.id || !user.email) {
      return { valid: false, reason: 'malformed_upstream_user' };
    }

    if (!isUserEligibleForBetaAccess(user, licenses)) {
      verifiedSessionCache.delete(cacheKey);
      return { valid: false, user, licenses, reason: 'beta_not_authorized' };
    }

    // Evict stale entries if cache grows large
    if (verifiedSessionCache.size > 1000) {
      const now = Date.now();
      for (const [k, v] of verifiedSessionCache.entries()) {
        if (v.expiresAt <= now) verifiedSessionCache.delete(k);
      }
    }

    verifiedSessionCache.set(cacheKey, {
      user,
      licenses,
      expiresAt: Date.now() + cfg.cacheTtlMs,
    });

    return { valid: true, user, licenses };
  } catch (err: any) {
    betaLog.warn('FS-Tech beta access verification failed (fail-closed)', {
      error: err?.message || String(err),
    });
    return { valid: false, reason: 'upstream_unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ensures an authenticated FS-Tech Beta user has an active PostgreSQL User + ApiKey
 * record inside Service Department so downstream JWT/RBAC/audit routes work cleanly.
 */
export async function ensureBetaAppUser(betaUser: BetaUserInfo): Promise<BetaMappedAppUser> {
  const cfg = getBetaAccessConfig();
  const normalizedEmail = betaUser.email.trim().toLowerCase();
  const targetRole: 'admin' | 'staff' =
    betaUser.role === 'admin' ? 'admin' : cfg.defaultAppRole;
  const displayName = (betaUser.displayName || betaUser.username || normalizedEmail.split('@')[0]).trim();

  let existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      apiKeyId: true,
    },
  });

  if (!existing) {
    const rawKey = await generateApiKey();
    const hashedKey = await hashApiKey(rawKey);
    const createdKey = await prisma.apiKey.create({
      data: {
        key: hashedKey,
        name: `FS-Tech Beta (${betaUser.username || normalizedEmail})`,
        isActive: true,
        permissions: { source: 'fs-tech-beta', role: targetRole },
      },
    });

    existing = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: displayName,
        role: targetRole,
        isActive: true,
        apiKeyId: createdKey.id,
        lastLoginAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        apiKeyId: true,
      },
    });

    await prisma.apiKey
      .update({
        where: { id: createdKey.id },
        data: { userId: existing.id },
      })
      .catch(() => {});
  } else {
    let apiKeyId = existing.apiKeyId;
    if (!apiKeyId) {
      const rawKey = await generateApiKey();
      const hashedKey = await hashApiKey(rawKey);
      const createdKey = await prisma.apiKey.create({
        data: {
          key: hashedKey,
          name: `FS-Tech Beta (${betaUser.username || normalizedEmail})`,
          userId: existing.id,
          isActive: true,
          permissions: { source: 'fs-tech-beta', role: existing.role },
        },
      });
      apiKeyId = createdKey.id;
    }

    if (!existing.isActive || existing.apiKeyId !== apiKeyId) {
      existing = await prisma.user.update({
        where: { id: existing.id },
        data: {
          isActive: true,
          apiKeyId,
          lastLoginAt: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          apiKeyId: true,
        },
      });
    }
  }

  return {
    id: existing.id,
    email: existing.email,
    name: existing.name,
    role: existing.role === 'admin' ? 'admin' : 'staff',
    apiKeyId: existing.apiKeyId,
  };
}

export function mintBetaAppJwt(appUser: BetaMappedAppUser): string {
  const secret =
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test' ? 'test-jwt-secret-must-be-at-least-32-chars-long' : '');
  if (!secret) {
    throw new Error('JWT_SECRET must be configured for Beta Access session bridging');
  }
  return jwt.sign(
    {
      userId: appUser.id,
      email: appUser.email,
      role: appUser.role,
      apiKeyId: appUser.apiKeyId,
      via: 'fs-tech-beta',
    },
    secret,
    { expiresIn: '12h' }
  );
}

export function isRequestSecure(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

export function buildBetaSessionCookie(req: Request, token: string, maxAgeSeconds = 30 * 86400): string {
  const cfg = getBetaAccessConfig();
  const parts = [
    `${cfg.cookieName}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (isRequestSecure(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearBetaSessionCookie(req: Request): string {
  return buildBetaSessionCookie(req, '', 0);
}

function isPublicBetaExemptPath(pathname: string): boolean {
  return (
    pathname === '/health' ||
    pathname === '/api/health' ||
    pathname === '/api/v1/health' ||
    pathname === '/robots.txt' ||
    pathname === '/beta-access' ||
    pathname.startsWith('/beta-access/')
  );
}

function expectsHtmlRedirect(req: Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  if (req.path.startsWith('/api/') || req.path.startsWith('/api-docs')) return false;
  // Never redirect static JS/CSS/media assets — return 401 so they cannot leak
  if (/\.(js|css|map|png|jpg|jpeg|svg|ico|woff2?|json)$/i.test(req.path)) return false;
  const accept = String(req.headers.accept || '');
  return accept.includes('text/html') || req.path === '/';
}

/**
 * Global fail-closed Beta Access Gate middleware.
 * Must be mounted BEFORE static SPA assets, /api-docs, /api, and /api/v1.
 */
export async function requireBetaAccess(
  req: BetaAccessRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isBetaAccessEnabled()) {
    next();
    return;
  }

  // Always disallow search indexing while in Closed Beta testing
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  // Allow CORS preflight and exempt health/beta-auth paths
  if (req.method === 'OPTIONS' || isPublicBetaExemptPath(req.path)) {
    next();
    return;
  }

  const token = extractBetaSessionToken(req);
  const cfg = getBetaAccessConfig();

  if (!token) {
    if (expectsHtmlRedirect(req)) {
      const nextTarget = req.originalUrl && req.originalUrl.startsWith('/') ? req.originalUrl : '/';
      res.redirect(302, `/beta-access/login?next=${encodeURIComponent(nextTarget)}`);
      return;
    }

    res.status(401).json({
      error: {
        code: 'BETA_ACCESS_REQUIRED',
        message: 'FS-Tech Closed Beta authentication is required to access Service Department.',
        loginUrl: '/beta-access/login',
        portalUrl: cfg.publicPortalUrl,
      },
    });
    return;
  }

  const verification = await verifyFSTechSessionToken(token);
  if (!verification.valid || !verification.user) {
    const isForbidden = verification.reason === 'beta_not_authorized';
    if (!isForbidden) {
      res.setHeader('Set-Cookie', buildClearBetaSessionCookie(req));
    }

    if (expectsHtmlRedirect(req)) {
      const reasonParam = isForbidden ? '&reason=not_authorized' : '';
      const nextTarget = req.originalUrl && req.originalUrl.startsWith('/') ? req.originalUrl : '/';
      res.redirect(302, `/beta-access/login?next=${encodeURIComponent(nextTarget)}${reasonParam}`);
      return;
    }

    res.status(isForbidden ? 403 : 401).json({
      error: {
        code: isForbidden ? 'BETA_ACCESS_FORBIDDEN' : 'BETA_ACCESS_REQUIRED',
        message: isForbidden
          ? 'Your FS-Tech account does not currently have active Beta Access. Contact an FS-Tech administrator.'
          : 'Your FS-Tech Beta session has expired or is invalid. Please sign in again.',
        loginUrl: '/beta-access/login',
        portalUrl: cfg.publicPortalUrl,
      },
    });
    return;
  }

  req.betaUser = verification.user;
  req.betaToken = token;
  next();
}
