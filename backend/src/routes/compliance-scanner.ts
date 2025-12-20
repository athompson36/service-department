/**
 * Compliance Scanner Routes
 * AI-powered compliance document scanning
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import {
  scanComplianceDocument,
  analyzeComplianceStatus,
  identifyMissingComplianceRequirements,
} from '../services/complianceScannerService';
import { sanitizeString, validateUrl } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';

export const complianceScannerRouter = Router();
const routeLogger = logger.withContext('ComplianceScannerRoute');

// All routes require authentication
complianceScannerRouter.use(authenticateApiKey);

/**
 * POST /api/compliance-scanner/scan
 * Scan a document for compliance information
 */
complianceScannerRouter.post('/scan', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { documentText, documentImageUrl } = (req as any).body;
  
  routeLogger.debug('Scanning compliance document');

  if (!documentText && !documentImageUrl) {
    throw new ValidationError('documentText or documentImageUrl is required');
  }

  // Sanitize inputs
  const sanitizedDocumentText = documentText ? sanitizeString(documentText, 50000) : '';
  let sanitizedDocumentImageUrl = undefined;
  if (documentImageUrl) {
    if (!validateUrl(documentImageUrl)) {
      throw new ValidationError('Invalid documentImageUrl format');
    }
    sanitizedDocumentImageUrl = sanitizeString(documentImageUrl, 500);
  }

  const result = await scanComplianceDocument(sanitizedDocumentText, sanitizedDocumentImageUrl);

  routeLogger.info('Compliance document scanned successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * GET /api/compliance-scanner/status
 * Analyze overall compliance status
 */
complianceScannerRouter.get('/status', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.debug('Analyzing compliance status');
  
  const result = await analyzeComplianceStatus();

  routeLogger.info('Compliance status analyzed successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * GET /api/compliance-scanner/missing-requirements
 * Identify missing compliance requirements
 */
complianceScannerRouter.get('/missing-requirements', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const businessTypeParam = ((req as any).query?.businessType as string) || 'electrical contractor';
  const stateParam = ((req as any).query?.state as string) || 'CA';
  
  routeLogger.debug('Identifying missing compliance requirements', { businessType: businessTypeParam, state: stateParam });

  // Sanitize inputs
  const businessType = sanitizeString(businessTypeParam, 100);
  const state = sanitizeString(stateParam, 2).toUpperCase();

  const result = await identifyMissingComplianceRequirements(businessType, state);

  routeLogger.info('Missing compliance requirements identified successfully');
  res.json({
    success: true,
    data: { missingRequirements: result },
  });
}));









