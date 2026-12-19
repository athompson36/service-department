/**
 * FS-Tech Closed Beta Access Routes (/beta-access/*)
 *
 * Provides the branded Closed Beta login gate, session bootstrap (/beta-access/me),
 * logout, and Device-Code OAuth proxy backed by the FS-Tech Beta Access System
 * (https://fs-tech.io / internal http://fs-tech-website:4100).
 */

import { Router, Request, Response } from 'express';
import {
  isBetaAccessEnabled,
  getBetaAccessConfig,
  extractBetaSessionToken,
  verifyFSTechSessionToken,
  isUserEligibleForBetaAccess,
  ensureBetaAppUser,
  mintBetaAppJwt,
  buildBetaSessionCookie,
  buildClearBetaSessionCookie,
  invalidateBetaSessionCache,
} from '../middleware/betaAccess';
import { logger } from '../utils/logger';

const log = logger.withContext('BetaAccessRoutes');
export const betaAccessRouter = Router();

function sanitizeNextPath(rawNext: unknown): string {
  if (typeof rawNext !== 'string') return '/';
  const trimmed = rawNext.trim();
  // Only allow safe same-origin relative paths (block protocol-relative //evil.com)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/beta-access')) {
    return '/';
  }
  return trimmed;
}

function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLoginGateHtml(options: {
  portalUrl: string;
  nextPath: string;
  errorMessage?: string;
}): string {
  const { portalUrl, nextPath, errorMessage } = options;
  const safePortalUrl = escapeHtml(portalUrl);
  const safeNext = escapeHtml(nextPath);
  const safeError = errorMessage ? escapeHtml(errorMessage) : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Service Department — FS-Tech Closed Beta Access</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background:
        radial-gradient(circle at 18% 20%, rgba(34, 211, 238, 0.14), transparent 42%),
        radial-gradient(circle at 82% 80%, rgba(139, 92, 246, 0.16), transparent 45%),
        #04060d;
      color: #f1f5f9;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: rgba(15, 23, 42, 0.78);
      border: 1px solid rgba(56, 189, 248, 0.25);
      border-radius: 24px;
      padding: 36px 32px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #67e8f9;
      background: rgba(6, 182, 212, 0.12);
      border: 1px solid rgba(34, 211, 238, 0.35);
      border-radius: 999px;
      padding: 5px 12px;
      margin-bottom: 18px;
    }
    .badge-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #22d3ee;
      box-shadow: 0 0 10px #22d3ee;
    }
    h1 {
      font-size: 26px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-bottom: 8px;
      background: linear-gradient(135deg, #ffffff 0%, #a5f3fc 60%, #c4b5fd 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .subtitle {
      font-size: 14px;
      line-height: 1.55;
      color: #94a3b8;
      margin-bottom: 24px;
    }
    .alert {
      background: rgba(244, 63, 94, 0.14);
      border: 1px solid rgba(251, 113, 133, 0.45);
      color: #fecdd3;
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 13px;
      line-height: 1.45;
      margin-bottom: 18px;
    }
    .alert.hidden { display: none; }
    .field {
      margin-bottom: 16px;
    }
    label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.03em;
      color: #cbd5e1;
      margin-bottom: 6px;
    }
    input[type="text"],
    input[type="password"] {
      width: 100%;
      padding: 12px 14px;
      border-radius: 12px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(2, 6, 23, 0.72);
      color: #f8fafc;
      font-size: 14px;
      outline: none;
      transition: border-color 0.18s ease, box-shadow 0.18s ease;
    }
    input:focus {
      border-color: #22d3ee;
      box-shadow: 0 0 0 3px rgba(34, 211, 238, 0.18);
    }
    button[type="submit"] {
      width: 100%;
      margin-top: 8px;
      padding: 13px 18px;
      border: none;
      border-radius: 12px;
      background: linear-gradient(135deg, #06b6d4 0%, #6366f1 100%);
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 10px 25px rgba(6, 182, 212, 0.25);
      transition: transform 0.14s ease, filter 0.14s ease, opacity 0.14s ease;
    }
    button[type="submit"]:hover { filter: brightness(1.08); transform: translateY(-1px); }
    button[type="submit"]:disabled { opacity: 0.65; cursor: not-allowed; transform: none; }
    .footer {
      margin-top: 22px;
      padding-top: 18px;
      border-top: 1px solid rgba(148, 163, 184, 0.16);
      font-size: 12px;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .footer a {
      color: #67e8f9;
      text-decoration: none;
      font-weight: 600;
    }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge"><span class="badge-dot"></span> FS-Tech Closed Beta Access</div>
    <h1>Service Department</h1>
    <p class="subtitle">
      This hosted testing instance on <strong>fs-dev</strong> is gated by the FS-Tech Beta Access System.
      Sign in with your authorized <strong>fs-tech.io</strong> beta or administrator credentials to continue.
    </p>
    <div id="error-box" class="alert ${safeError ? '' : 'hidden'}" role="alert">${safeError}</div>
    <form id="beta-login-form" method="POST" action="/beta-access/login" autocomplete="on">
      <input type="hidden" name="next" value="${safeNext}" />
      <div class="field">
        <label for="identifier">FS-Tech Username or Email</label>
        <input id="identifier" name="identifier" type="text" required autofocus autocomplete="username" placeholder="username or email@fs-tech.io" />
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" required autocomplete="current-password" placeholder="Enter your FS-Tech password" />
      </div>
      <button id="submit-btn" type="submit">Sign In with FS-Tech Beta Account</button>
    </form>
    <div class="footer">
      <span>Invitation-only testing environment</span>
      <a href="${safePortalUrl}" target="_blank" rel="noopener noreferrer">Open FS-Tech Beta Portal &rarr;</a>
    </div>
  </main>
  <script>
    (function () {
      var form = document.getElementById('beta-login-form');
      var errBox = document.getElementById('error-box');
      var btn = document.getElementById('submit-btn');
      if (!form) return;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        errBox.classList.add('hidden');
        errBox.textContent = '';
        btn.disabled = true;
        btn.textContent = 'Verifying FS-Tech Beta Access...';
        var payload = {
          identifier: document.getElementById('identifier').value.trim(),
          password: document.getElementById('password').value,
          next: form.querySelector('input[name="next"]').value || '/'
        };
        fetch('/beta-access/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload)
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              throw new Error((res.data && res.data.error && (res.data.error.message || res.data.error)) || 'Authentication failed.');
            }
            window.location.assign((res.data && res.data.redirectTo) || '/');
          })
          .catch(function (err) {
            errBox.textContent = err.message || 'Unable to verify FS-Tech Beta credentials.';
            errBox.classList.remove('hidden');
            btn.disabled = false;
            btn.textContent = 'Sign In with FS-Tech Beta Account';
          });
      });
    })();
  </script>
</body>
</html>`;
}

/**
 * GET /beta-access/status
 * Reports whether FS-Tech Beta Access gating is active and whether caller has an active session.
 */
betaAccessRouter.get('/status', async (req: Request, res: Response) => {
  const cfg = getBetaAccessConfig();
  if (!cfg.enabled) {
    res.json({
      enabled: false,
      authenticated: false,
      portalUrl: cfg.publicPortalUrl,
    });
    return;
  }

  const token = extractBetaSessionToken(req);
  if (!token) {
    res.json({
      enabled: true,
      authenticated: false,
      loginUrl: '/beta-access/login',
      portalUrl: cfg.publicPortalUrl,
    });
    return;
  }

  const verification = await verifyFSTechSessionToken(token);
  res.json({
    enabled: true,
    authenticated: Boolean(verification.valid && verification.user),
    betaUser: verification.valid ? verification.user : null,
    loginUrl: '/beta-access/login',
    portalUrl: cfg.publicPortalUrl,
  });
});

/**
 * GET /beta-access/me
 * Bootstraps an authenticated beta tester into the Service Department web UI
 * by verifying their FS-Tech Beta session live and returning a signed Service Dept JWT.
 */
betaAccessRouter.get('/me', async (req: Request, res: Response) => {
  const cfg = getBetaAccessConfig();
  if (!cfg.enabled) {
    res.json({
      enabled: false,
      authenticated: false,
    });
    return;
  }

  const token = extractBetaSessionToken(req);
  if (!token) {
    res.status(401).json({
      enabled: true,
      authenticated: false,
      error: {
        code: 'BETA_ACCESS_REQUIRED',
        message: 'Not signed in to FS-Tech Beta Access.',
      },
    });
    return;
  }

  const verification = await verifyFSTechSessionToken(token);
  if (!verification.valid || !verification.user) {
    res.setHeader('Set-Cookie', buildClearBetaSessionCookie(req));
    res.status(verification.reason === 'beta_not_authorized' ? 403 : 401).json({
      enabled: true,
      authenticated: false,
      error: {
        code: verification.reason === 'beta_not_authorized' ? 'BETA_ACCESS_FORBIDDEN' : 'BETA_ACCESS_REQUIRED',
        message: 'FS-Tech Beta session is invalid or unauthorized.',
      },
    });
    return;
  }

  try {
    const appUser = await ensureBetaAppUser(verification.user);
    const accessToken = mintBetaAppJwt(appUser);
    res.json({
      enabled: true,
      authenticated: true,
      portalUrl: cfg.publicPortalUrl,
      betaUser: verification.user,
      user: appUser,
      accessToken,
    });
  } catch (err: any) {
    log.error('Failed to provision Service Department user for FS-Tech Beta session', err instanceof Error ? err : new Error(String(err)));
    res.status(500).json({
      error: {
        code: 'BETA_PROVISION_ERROR',
        message: 'Authenticated with FS-Tech Beta, but failed to initialize Service Department session.',
      },
    });
  }
});

/**
 * GET /beta-access/login
 * Renders the FS-Tech Closed Beta Access login gate (or redirects immediately if already signed in).
 */
betaAccessRouter.get('/login', async (req: Request, res: Response) => {
  const cfg = getBetaAccessConfig();
  const nextPath = sanitizeNextPath(req.query.next);

  if (!cfg.enabled) {
    res.redirect(302, nextPath);
    return;
  }

  const token = extractBetaSessionToken(req);
  if (token) {
    const verification = await verifyFSTechSessionToken(token);
    if (verification.valid && verification.user) {
      res.redirect(302, nextPath);
      return;
    }
  }

  const reason = String(req.query.reason || '');
  const errorMessage =
    reason === 'not_authorized'
      ? 'Your FS-Tech account does not have active Closed Beta access. Contact an FS-Tech administrator.'
      : undefined;

  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store');
  res.type('text/html; charset=utf-8');
  res.send(renderLoginGateHtml({ portalUrl: cfg.publicPortalUrl, nextPath, errorMessage }));
});

/**
 * POST /beta-access/login
 * Authenticates credentials against the FS-Tech Beta Access System (fs-tech-website),
 * enforces Beta eligibility, sets HttpOnly session cookie, and bridges into Service Dept.
 */
betaAccessRouter.post('/login', async (req: Request, res: Response) => {
  const cfg = getBetaAccessConfig();
  const wantsJson =
    String(req.headers.accept || '').includes('application/json') ||
    req.is('application/json');
  const nextPath = sanitizeNextPath(req.body?.next || req.query?.next);

  const identifier = String(req.body?.identifier || req.body?.email || req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!identifier || !password) {
    if (wantsJson) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Username/email and password are required.' } });
    } else {
      res.status(400).type('text/html; charset=utf-8').send(
        renderLoginGateHtml({
          portalUrl: cfg.publicPortalUrl,
          nextPath,
          errorMessage: 'Please enter your FS-Tech username or email and password.',
        })
      );
    }
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const upstream = await fetch(`${cfg.apiUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ identifier, email: identifier, password }),
      signal: controller.signal,
    });

    const data = (await upstream.json().catch(() => ({}))) as any;

    if (!upstream.ok || !data?.token || !data?.user) {
      const msg = data?.error || 'Invalid FS-Tech username/email or password.';
      if (wantsJson) {
        res.status(upstream.status === 403 ? 403 : 401).json({
          error: { code: 'BETA_LOGIN_FAILED', message: msg },
        });
      } else {
        res.status(upstream.status === 403 ? 403 : 401).type('text/html; charset=utf-8').send(
          renderLoginGateHtml({ portalUrl: cfg.publicPortalUrl, nextPath, errorMessage: msg })
        );
      }
      return;
    }

    const licenses = Array.isArray(data.licenses) ? data.licenses : [];
    if (!isUserEligibleForBetaAccess(data.user, licenses)) {
      // Revoke the upstream session we just created since this user is not Beta-authorized
      fetch(`${cfg.apiUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.token}` },
      }).catch(() => {});

      const msg = 'Your FS-Tech account does not currently have active Beta Access.';
      if (wantsJson) {
        res.status(403).json({ error: { code: 'BETA_ACCESS_FORBIDDEN', message: msg } });
      } else {
        res.status(403).type('text/html; charset=utf-8').send(
          renderLoginGateHtml({ portalUrl: cfg.publicPortalUrl, nextPath, errorMessage: msg })
        );
      }
      return;
    }

    const appUser = await ensureBetaAppUser(data.user);
    const accessToken = mintBetaAppJwt(appUser);

    res.setHeader('Set-Cookie', buildBetaSessionCookie(req, data.token));
    log.info('FS-Tech Beta tester signed into Service Department', {
      username: data.user.username,
      role: data.user.role,
      appRole: appUser.role,
    });

    if (wantsJson) {
      res.json({
        authenticated: true,
        betaUser: data.user,
        user: appUser,
        accessToken,
        redirectTo: nextPath,
      });
    } else {
      res.redirect(302, nextPath);
    }
  } catch (err: any) {
    log.error('Error authenticating against FS-Tech Beta Access System', err instanceof Error ? err : new Error(String(err)));
    const msg = 'Unable to reach the FS-Tech Beta Access System right now. Please try again.';
    if (wantsJson) {
      res.status(503).json({ error: { code: 'BETA_SYSTEM_UNAVAILABLE', message: msg } });
    } else {
      res.status(503).type('text/html; charset=utf-8').send(
        renderLoginGateHtml({ portalUrl: cfg.publicPortalUrl, nextPath, errorMessage: msg })
      );
    }
  } finally {
    clearTimeout(timer);
  }
});

/**
 * POST /beta-access/logout
 * Clears local cache + HttpOnly cookie and revokes the FS-Tech session upstream.
 */
betaAccessRouter.post('/logout', async (req: Request, res: Response) => {
  const cfg = getBetaAccessConfig();
  const token = extractBetaSessionToken(req);

  if (token) {
    invalidateBetaSessionCache(token);
    if (isBetaAccessEnabled()) {
      fetch(`${cfg.apiUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  }

  res.setHeader('Set-Cookie', buildClearBetaSessionCookie(req));
  res.json({ status: 'signed_out', loginUrl: '/beta-access/login' });
});

/**
 * POST /beta-access/device/start & /beta-access/device/poll
 * Allows Electron desktop or mobile testers to pair with their FS-Tech Beta account.
 */
betaAccessRouter.post('/device/start', async (req: Request, res: Response) => {
  const cfg = getBetaAccessConfig();
  try {
    const upstream = await fetch(`${cfg.apiUrl}/api/v1/auth/device/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        machineFingerprint: req.body?.machineFingerprint || 'service-department-client',
        machineName: req.body?.machineName || 'Service Department Admin',
        osPlatform: req.body?.osPlatform || 'Web / Desktop',
      }),
    });
    const data = (await upstream.json().catch(() => ({}))) as any;
    res.status(upstream.status).json({
      ...data,
      verificationUrl: data?.verificationPath ? `${cfg.publicPortalUrl}${data.verificationPath}` : cfg.publicPortalUrl,
    });
  } catch (err: any) {
    res.status(503).json({ error: { code: 'BETA_SYSTEM_UNAVAILABLE', message: 'FS-Tech Beta Access System unreachable.' } });
  }
});

betaAccessRouter.post('/device/poll', async (req: Request, res: Response) => {
  const cfg = getBetaAccessConfig();
  try {
    const upstream = await fetch(`${cfg.apiUrl}/api/v1/auth/device/poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ deviceCode: req.body?.deviceCode || '' }),
    });
    const data = (await upstream.json().catch(() => ({}))) as any;
    if (upstream.ok && data?.status === 'approved' && data?.token && data?.user) {
      if (!isUserEligibleForBetaAccess(data.user, data.licenses || [])) {
        res.status(403).json({ error: { code: 'BETA_ACCESS_FORBIDDEN', message: 'FS-Tech account lacks active Beta Access.' } });
        return;
      }
      const appUser = await ensureBetaAppUser(data.user);
      const accessToken = mintBetaAppJwt(appUser);
      res.setHeader('Set-Cookie', buildBetaSessionCookie(req, data.token));
      res.json({
        status: 'approved',
        betaUser: data.user,
        user: appUser,
        accessToken,
        fstechToken: data.token,
      });
      return;
    }
    res.status(upstream.status).json(data);
  } catch (err: any) {
    res.status(503).json({ error: { code: 'BETA_SYSTEM_UNAVAILABLE', message: 'FS-Tech Beta Access System unreachable.' } });
  }
});
