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
import { sanitizeString } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';

export const legalAidRouter = Router();
const routeLogger = logger.withContext('LegalAidRoute');

// All routes require authentication
legalAidRouter.use(authenticateApiKey);

/**
 * POST /api/legal-aid/review-contract
 * Review a contract
 */
legalAidRouter.post('/review-contract', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { contractText, contractType } = (req as any).body;
  
  routeLogger.debug('Reviewing contract', { contractType });

  if (!contractText) {
    throw new ValidationError('contractText is required');
  }

  // Sanitize inputs
  const sanitizedContractText = sanitizeString(contractText, 50000); // 50KB max
  const sanitizedContractType = contractType ? sanitizeString(contractType, 100) : undefined;

  const result = await reviewContract(sanitizedContractText, sanitizedContractType);

  routeLogger.info('Contract reviewed successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/legal-aid/answer-question
 * Answer a legal question
 */
legalAidRouter.post('/answer-question', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { question } = (req as any).body;
  
  routeLogger.debug('Answering legal question');

  if (!question) {
    throw new ValidationError('question is required');
  }

  // Sanitize question
  const sanitizedQuestion = sanitizeString(question, 2000);

  const result = await answerLegalQuestion(sanitizedQuestion);

  routeLogger.info('Legal question answered successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/legal-aid/identify-risks
 * Identify legal risks
 */
legalAidRouter.post('/identify-risks', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { contracts, employees, customers, recentIssues } = (req as any).body;
  
  routeLogger.debug('Identifying legal risks');

  // Sanitize inputs if they are strings
  const sanitizedContracts = typeof contracts === 'string' ? sanitizeString(contracts, 10000) : contracts;
  const sanitizedEmployees = typeof employees === 'string' ? sanitizeString(employees, 10000) : employees;
  const sanitizedCustomers = typeof customers === 'string' ? sanitizeString(customers, 10000) : customers;
  const sanitizedRecentIssues = typeof recentIssues === 'string' ? sanitizeString(recentIssues, 10000) : recentIssues;

  const result = await identifyLegalRisks({
    contracts: sanitizedContracts,
    employees: sanitizedEmployees,
    customers: sanitizedCustomers,
    recentIssues: sanitizedRecentIssues,
  });

  routeLogger.info('Legal risks identified successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/legal-aid/draft-document
 * Draft a legal document
 */
legalAidRouter.post('/draft-document', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { documentType, requirements } = (req as any).body;
  
  routeLogger.debug('Drafting legal document', { documentType });

  if (!documentType || !requirements) {
    throw new ValidationError('documentType and requirements are required');
  }

  // Validate and sanitize inputs
  const validDocumentTypes = ['contract', 'agreement', 'letter', 'notice'];
  if (!validDocumentTypes.includes(documentType)) {
    throw new ValidationError(`documentType must be one of: ${validDocumentTypes.join(', ')}`);
  }
  const sanitizedDocumentType = documentType as 'contract' | 'agreement' | 'letter' | 'notice';
  const sanitizedRequirements = typeof requirements === 'string' 
    ? sanitizeString(requirements, 10000) 
    : requirements;

  const result = await draftLegalDocument(sanitizedDocumentType, sanitizedRequirements);

  routeLogger.info('Legal document drafted successfully');
  res.json({
    success: true,
    data: result,
  });
}));









