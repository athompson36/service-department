/**
 * Security & Hardening Regression Tests
 * Verifies the critical backend security fixes implemented during the full refinement pass.
 */

import { encryptionService } from '../../services/encryptionService';
import { exportToCSV } from '../../utils/export';
import { formatErrorResponse, sendErrorResponse } from '../../utils/errors';
import { sanitizeRequest, validateFileUpload, xssProtection } from '../../middleware/security';
import { validateConfig } from '../../utils/configValidator';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock('../../services/emailService', () => ({
  createEmailDraft: jest.fn().mockResolvedValue({ id: 'draft-1' }),
  sendEmail: jest.fn().mockResolvedValue({ success: true }),
}));

jest.mock('../../utils/auditLogger', () => ({
  logAuditEvent: jest.fn().mockResolvedValue(undefined),
}));

import prisma from '../../lib/prisma';
import * as emailService from '../../services/emailService';
import { PasswordResetService } from '../../services/passwordResetService';

describe('Backend Refinement Hardening', () => {
  describe('encryptionService', () => {
    it('encrypts with enc:v1: prefix and round-trips cleanly', () => {
      const plaintext = 'routing-123456789-account-987654321';
      const encrypted = encryptionService.encrypt(plaintext);
      expect(encrypted.startsWith('enc:v1:')).toBe(true);
      expect(encryptionService.isEncrypted(encrypted)).toBe(true);
      expect(encryptionService.isEncrypted(plaintext)).toBe(false);
      expect(encryptionService.decrypt(encrypted)).toBe(plaintext);
    });

    it('supports legacy prefixless iv:tag:ciphertext decryption for existing rows', () => {
      const encrypted = encryptionService.encrypt('legacy-secret');
      const legacyFormat = encrypted.replace(/^enc:v1:/, '');
      expect(encryptionService.decrypt(legacyFormat)).toBe('legacy-secret');
    });
  });

  describe('PasswordResetService (account-takeover fix)', () => {
    const service = new PasswordResetService();

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('rejects arbitrary unissued reset tokens', async () => {
      const result = await service.verifyResetToken('forged-token-123', 'admin@example.com');
      expect(result.valid).toBe(false);
    });

    it('issues a single-use hashed token, ignores caller resetUrl phishing, and blocks token reuse', async () => {
      const prevEnv = process.env.NODE_ENV;
      const prevFrontend = process.env.FRONTEND_URL;
      process.env.NODE_ENV = 'development';
      process.env.FRONTEND_URL = 'https://trusted.example.com';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: 'user-1',
        email: 'admin@example.com',
        passwordHash: 'existing-hash',
        isActive: true,
      });
      (prisma.user.update as jest.Mock).mockResolvedValue({ id: 'user-1' });

      try {
        const reqRes = await service.requestPasswordReset(
          'admin@example.com',
          'https://evil-phisher.example.net/steal'
        );
        expect(reqRes.success).toBe(true);
        expect(reqRes.token).toBeDefined();

        // Confirm reset email used trusted FRONTEND_URL, not attacker-supplied URL
        const draftArgs = (emailService.createEmailDraft as jest.Mock).mock.calls[0][0];
        expect(draftArgs.bodyHtml).toContain('https://trusted.example.com/reset-password');
        expect(draftArgs.bodyHtml).not.toContain('evil-phisher');

        // Token validates for the right email, fails for wrong email
        const wrongEmail = await service.verifyResetToken(reqRes.token!, 'other@example.com');
        expect(wrongEmail.valid).toBe(false);

        const validCheck = await service.verifyResetToken(reqRes.token!, 'admin@example.com');
        expect(validCheck.valid).toBe(true);
        expect(validCheck.userId).toBe('user-1');

        // Reset password consumes the token
        const resetRes = await service.resetPassword(
          reqRes.token!,
          'admin@example.com',
          'NewStr0ng!Pass#2026'
        );
        expect(resetRes.success).toBe(true);

        // Reuse of consumed token MUST fail
        const reuseCheck = await service.verifyResetToken(reqRes.token!, 'admin@example.com');
        expect(reuseCheck.valid).toBe(false);
      } finally {
        process.env.NODE_ENV = prevEnv;
        if (prevFrontend === undefined) delete process.env.FRONTEND_URL;
        else process.env.FRONTEND_URL = prevFrontend;
      }
    });
  });

  describe('CSV formula-injection neutralization (exportToCSV)', () => {
    it('prefixes dangerous spreadsheet formula cells with a single quote', () => {
      const headers: Record<string, string> = {};
      let sentBody = '';
      const res: any = {
        setHeader: (k: string, v: string) => {
          headers[k] = v;
        },
        send: (body: string) => {
          sentBody = body;
        },
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      };

      exportToCSV(
        res,
        [
          { name: '=CMD("calc")', note: '+1+1', tag: '-2+3', email: '@SUM(A1:A5)', safe: 'Acme LLC' },
        ],
        'customers'
      );

      expect(headers['Content-Type']).toBe('text/csv');
      expect(sentBody).toContain("'=CMD");
      expect(sentBody).toContain("'+1+1");
      expect(sentBody).toContain("'-2+3");
      expect(sentBody).toContain("'@SUM(A1:A5)");
      expect(sentBody).toContain('Acme LLC');
    });
  });

  describe('Security middleware hardening', () => {
    it('strips prototype-pollution keys (__proto__, constructor, prototype)', () => {
      const payload = JSON.parse(
        '{"name":"Acme","__proto__":{"polluted":true},"constructor":{"bad":1},"nested":{"prototype":{"x":1},"ok":"yes"}}'
      );
      const req: any = { body: payload, query: {} };
      const res: any = {};
      const next = jest.fn();

      sanitizeRequest(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.body.name).toBe('Acme');
      expect(Object.prototype.hasOwnProperty.call(req.body, '__proto__')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(req.body, 'constructor')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(req.body.nested, 'prototype')).toBe(false);
      expect(req.body.nested.ok).toBe('yes');
      expect(({} as any).polluted).toBeUndefined();
    });

    it('blocks dangerous upload extensions (.html, .svg, .php) and allows clean PDFs', () => {
      expect(validateFileUpload({ originalname: 'xss.svg', mimetype: 'image/svg+xml', size: 100 }).valid).toBe(false);
      expect(validateFileUpload({ originalname: 'phish.html', mimetype: 'text/html', size: 100 }).valid).toBe(false);
      expect(validateFileUpload({ originalname: 'shell.php', mimetype: 'application/x-php', size: 100 }).valid).toBe(false);
      expect(validateFileUpload({ originalname: 'invoice.pdf', mimetype: 'application/pdf', size: 1024 }).valid).toBe(true);
    });

    it('emits HSTS header when NODE_ENV=production', () => {
      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      const headers: Record<string, string> = {};
      const res: any = {
        setHeader: (k: string, v: string) => {
          headers[k] = v;
        },
        getHeader: (k: string) => headers[k],
      };
      const next = jest.fn();

      try {
        xssProtection({} as any, res, next);
        expect(headers['Strict-Transport-Security']).toContain('max-age=');
        expect(headers['X-Frame-Options']).toBe('DENY');
      } finally {
        process.env.NODE_ENV = prevEnv;
      }
    });
  });

  describe('Prisma error mapping (sendErrorResponse & formatErrorResponse)', () => {
    it('maps P2002 to HTTP 409 and P2025 to HTTP 404', () => {
      const makeRes = () => {
        const res: any = { statusCode: 0, body: null };
        res.status = (code: number) => {
          res.statusCode = code;
          return res;
        };
        res.json = (body: any) => {
          res.body = body;
          return res;
        };
        return res;
      };

      const dupError = Object.assign(new Error('Unique constraint'), {
        name: 'PrismaClientKnownRequestError',
        code: 'P2002',
        meta: { target: ['email'] },
      });
      const dupRes = makeRes();
      sendErrorResponse(dupRes, dupError, 'Test');
      expect(dupRes.statusCode).toBe(409);

      const missingError = Object.assign(new Error('Not found'), {
        name: 'PrismaClientKnownRequestError',
        code: 'P2025',
        meta: { cause: 'Record not found' },
      });
      const missingRes = makeRes();
      sendErrorResponse(missingRes, missingError, 'Test');
      expect(missingRes.statusCode).toBe(404);
    });

    it('omits Prisma internal meta details in production', () => {
      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const dupError = Object.assign(new Error('Unique constraint'), {
          name: 'PrismaClientKnownRequestError',
          code: 'P2002',
          meta: { target: ['internal_col'] },
        });
        const formatted = formatErrorResponse(dupError);
        expect(formatted.error.details).toBeUndefined();
      } finally {
        process.env.NODE_ENV = prevEnv;
      }
    });
  });

  describe('configValidator', () => {
    it('accepts both postgres:// and postgresql:// URLs when required secrets are set', () => {
      const prevDb = process.env.DATABASE_URL;
      process.env.DATABASE_URL = 'postgres://user:pass@localhost:5432/service_dept';
      try {
        const result = validateConfig();
        expect(result.valid).toBe(true);
      } finally {
        if (prevDb === undefined) delete process.env.DATABASE_URL;
        else process.env.DATABASE_URL = prevDb;
      }
    });
  });
});
