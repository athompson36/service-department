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

export const complianceScannerRouter = Router();

// All routes require authentication
complianceScannerRouter.use(authenticateApiKey);

/**
 * POST /api/compliance-scanner/scan
 * Scan a document for compliance information
 */
complianceScannerRouter.post('/scan', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { documentText, documentImageUrl } = req.body;

    if (!documentText && !documentImageUrl) {
      return res.status(400).json({
        success: false,
        error: { message: 'documentText or documentImageUrl is required' },
      });
    }

    const result = await scanComplianceDocument(documentText || '', documentImageUrl);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error scanning compliance document:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to scan compliance document' },
    });
  }
});

/**
 * GET /api/compliance-scanner/status
 * Analyze overall compliance status
 */
complianceScannerRouter.get('/status', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await analyzeComplianceStatus();

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error analyzing compliance status:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to analyze compliance status' },
    });
  }
});

/**
 * GET /api/compliance-scanner/missing-requirements
 * Identify missing compliance requirements
 */
complianceScannerRouter.get('/missing-requirements', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const businessType = (req.query.businessType as string) || 'electrical contractor';
    const state = (req.query.state as string) || 'CA';

    const result = await identifyMissingComplianceRequirements(businessType, state);

    res.json({
      success: true,
      data: { missingRequirements: result },
    });
  } catch (error: any) {
    console.error('Error identifying missing compliance requirements:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to identify missing compliance requirements' },
    });
  }
});









