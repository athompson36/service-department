/**
 * Legal Aid Routes
 * AI-powered legal assistance and contract review
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import {
  reviewContract,
  answerLegalQuestion,
  identifyLegalRisks,
  draftLegalDocument,
} from '../services/legalAidService';

export const legalAidRouter = Router();

// All routes require authentication
legalAidRouter.use(authenticateApiKey);

/**
 * POST /api/legal-aid/review-contract
 * Review a contract
 */
legalAidRouter.post('/review-contract', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { contractText, contractType } = req.body;

    if (!contractText) {
      return res.status(400).json({
        success: false,
        error: { message: 'contractText is required' },
      });
    }

    const result = await reviewContract(contractText, contractType);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error reviewing contract:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to review contract' },
    });
  }
});

/**
 * POST /api/legal-aid/answer-question
 * Answer a legal question
 */
legalAidRouter.post('/answer-question', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({
        success: false,
        error: { message: 'question is required' },
      });
    }

    const result = await answerLegalQuestion(question);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error answering legal question:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to answer legal question' },
    });
  }
});

/**
 * POST /api/legal-aid/identify-risks
 * Identify legal risks
 */
legalAidRouter.post('/identify-risks', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { contracts, employees, customers, recentIssues } = req.body;

    const result = await identifyLegalRisks({
      contracts,
      employees,
      customers,
      recentIssues,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error identifying legal risks:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to identify legal risks' },
    });
  }
});

/**
 * POST /api/legal-aid/draft-document
 * Draft a legal document
 */
legalAidRouter.post('/draft-document', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { documentType, requirements } = req.body;

    if (!documentType || !requirements) {
      return res.status(400).json({
        success: false,
        error: { message: 'documentType and requirements are required' },
      });
    }

    const result = await draftLegalDocument(documentType, requirements);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error drafting legal document:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to draft legal document' },
    });
  }
});









