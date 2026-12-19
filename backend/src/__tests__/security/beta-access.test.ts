/**
 * FS-Tech Closed Beta Access Gate Tests
 * Verifies fail-closed enforcement, eligibility checks, cookie/header extraction,
 * HTML redirect vs API 401 behavior, and cache invalidation.
 */

import {
  requireBetaAccess,
  isUserEligibleForBetaAccess,
  extractBetaSessionToken,
  clearBetaSessionCache,
  invalidateBetaSessionCache,
} from '../../middleware/betaAccess';

describe('FS-Tech Beta Access Middleware', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.BETA_ACCESS_ENABLED = 'true';
    process.env.BETA_ACCESS_API_URL = 'http://fs-tech-website:4100';
    process.env.BETA_ACCESS_PUBLIC_URL = 'https://fs-tech.io';
    process.env.BETA_ACCESS_REQUIRE_ACTIVE_BETA = 'true';
    clearBetaSessionCache();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    clearBetaSessionCache();
  });

  function makeRes() {
    const headers: Record<string, string> = {};
    const res: any = {
      statusCode: 200,
      body: null,
      redirectStatus: null,
      redirectLocation: null,
      setHeader(k: string, v: string) {
        headers[k.toLowerCase()] = v;
      },
      getHeader(k: string) {
        return headers[k.toLowerCase()];
      },
      status(code: number) {
        res.statusCode = code;
        return res;
      },
      json(payload: any) {
        res.body = payload;
        return res;
      },
      redirect(code: number, loc: string) {
        res.redirectStatus = code;
        res.redirectLocation = loc;
        return res;
      },
    };
    return res;
  }

  it('passes through when BETA_ACCESS_ENABLED is not true', async () => {
    process.env.BETA_ACCESS_ENABLED = 'false';
    const next = jest.fn();
    await requireBetaAccess({ method: 'GET', path: '/api/v1/customers', headers: {} } as any, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('allows exempt health and /beta-access routes without session', async () => {
    for (const p of ['/health', '/api/health', '/api/v1/health', '/robots.txt', '/beta-access/login']) {
      const next = jest.fn();
      const res = makeRes();
      await requireBetaAccess({ method: 'GET', path: p, headers: {} } as any, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.getHeader('x-robots-tag')).toBe('noindex, nofollow');
    }
  });

  it('redirects unauthenticated HTML browser navigation to /beta-access/login', async () => {
    const next = jest.fn();
    const res = makeRes();
    await requireBetaAccess(
      {
        method: 'GET',
        path: '/',
        originalUrl: '/',
        headers: { accept: 'text/html,application/xhtml+xml' },
      } as any,
      res,
      next
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.redirectStatus).toBe(302);
    expect(res.redirectLocation).toBe('/beta-access/login?next=%2F');
  });

  it('returns 401 BETA_ACCESS_REQUIRED for unauthenticated API and static JS bundle requests', async () => {
    for (const p of ['/api/v1/customers', '/app.bundle.js']) {
      const next = jest.fn();
      const res = makeRes();
      await requireBetaAccess(
        { method: 'GET', path: p, originalUrl: p, headers: { accept: '*/*' } } as any,
        res,
        next
      );
      expect(next).not.toHaveBeenCalled();
      expect(res.statusCode).toBe(401);
      expect(res.body?.error?.code).toBe('BETA_ACCESS_REQUIRED');
    }
  });

  it('fails closed (401) when fs-tech-website is unreachable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED')) as any;
    const next = jest.fn();
    const res = makeRes();
    await requireBetaAccess(
      {
        method: 'GET',
        path: '/api/v1/jobs',
        originalUrl: '/api/v1/jobs',
        headers: { 'x-fstech-token': 'valid-looking-fstech-session-token-123456' },
      } as any,
      res,
      next
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
  });

  it('blocks suspended or non-beta customer accounts with 403', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        user: {
          id: 'usr_1',
          username: 'plainuser',
          email: 'plain@example.com',
          displayName: 'Plain User',
          role: 'customer',
          accountStatus: 'active',
          betaStatus: 'none',
          betaChannel: 'stable',
        },
        licenses: [],
      }),
    }) as any;

    const next = jest.fn();
    const res = makeRes();
    await requireBetaAccess(
      {
        method: 'GET',
        path: '/api/v1/customers',
        originalUrl: '/api/v1/customers',
        headers: { cookie: 'sd_fstech_session=session-token-for-non-beta-12345' },
      } as any,
      res,
      next
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect(res.body?.error?.code).toBe('BETA_ACCESS_FORBIDDEN');
  });

  it('allows active beta testers and caches positive verification until invalidated', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        user: {
          id: 'usr_beta',
          username: 'ian',
          email: 'ian@fs-tech.io',
          displayName: 'Ian',
          role: 'customer',
          accountStatus: 'active',
          betaStatus: 'active',
          betaChannel: 'beta',
        },
        licenses: [],
      }),
    });
    global.fetch = fetchMock as any;

    const req1: any = {
      method: 'GET',
      path: '/api/v1/customers',
      headers: { cookie: 'sd_fstech_session=active-beta-token-1234567890' },
    };
    const next1 = jest.fn();
    await requireBetaAccess(req1, makeRes(), next1);
    expect(next1).toHaveBeenCalledTimes(1);
    expect(req1.betaUser?.username).toBe('ian');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Cached hit avoids duplicate upstream call
    const next2 = jest.fn();
    await requireBetaAccess({ ...req1 }, makeRes(), next2);
    expect(next2).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Invalidating cache forces fresh upstream check
    invalidateBetaSessionCache('active-beta-token-1234567890');
    const next3 = jest.fn();
    await requireBetaAccess({ ...req1 }, makeRes(), next3);
    expect(next3).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('evaluates eligibility rules accurately and ignores tsd_ API keys in Bearer header', () => {
    expect(
      isUserEligibleForBetaAccess({
        id: '1',
        username: 'andrew',
        email: 'a@fs-tech.io',
        displayName: 'Andrew',
        role: 'admin',
        accountStatus: 'active',
        betaStatus: 'none',
        betaChannel: 'nightly',
      })
    ).toBe(true);

    expect(
      isUserEligibleForBetaAccess({
        id: '2',
        username: 'suspended',
        email: 's@fs-tech.io',
        displayName: 'Suspended',
        role: 'admin',
        accountStatus: 'suspended',
        betaStatus: 'active',
        betaChannel: 'beta',
      })
    ).toBe(false);

    expect(
      extractBetaSessionToken({
        headers: { authorization: 'Bearer tsd_abcdef1234567890' },
      } as any)
    ).toBeNull();
  });
});
