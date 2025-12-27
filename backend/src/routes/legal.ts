/**
 * Legal Documents Routes
 * Handles legal document management
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { param, query, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { asyncHandler, NotFoundError, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import prisma from '../lib/prisma';

export const legalRouter = Router();
const routeLogger = logger.withContext('LegalRoute');

// Apply authentication to all routes
legalRouter.use(authenticateApiKey);

/**
 * GET /api/legal/documents
 * List all legal documents
 */
legalRouter.get(
  '/documents',
  [
    query('type').optional().isString(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { type, startDate, endDate } = (req as any).query;

    routeLogger.debug('Fetching legal documents', { type });

    const where: any = {};
    
    if (type) {
      where.type = type as string;
    }
    
    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.date.lte = new Date(endDate as string);
      }
    }

    const documents = await prisma.legalDocument.findMany({
      where,
      orderBy: { date: 'desc' },
    });

    // Transform to match frontend expectations
    const transformedDocuments = documents.map((doc) => ({
      id: doc.id,
      title: doc.title,
      type: doc.type,
      content: doc.content,
      date: doc.date ? doc.date.toISOString() : null,
      notes: doc.notes,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    }));

    routeLogger.info(`Fetched ${documents.length} legal documents`);
    return res.json({
      data: transformedDocuments,
      meta: {
        count: documents.length,
      },
    });
  })
);

/**
 * GET /api/legal/documents/:id
 * Get a specific legal document
 */
legalRouter.get(
  '/documents/:id',
  [
    param('id').isString().notEmpty(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = (req as any).params;

    routeLogger.debug(`Fetching legal document: ${id}`);

    const document = await prisma.legalDocument.findUnique({
      where: { id },
    });

    if (!document) {
      throw new NotFoundError('Legal document', id);
    }

    // Transform to match frontend expectations
    const transformedDocument = {
      id: document.id,
      title: document.title,
      type: document.type,
      content: document.content,
      date: document.date ? document.date.toISOString() : null,
      notes: document.notes,
      createdAt: document.createdAt.toISOString(),
      updatedAt: document.updatedAt.toISOString(),
    };

    return res.json({
      data: transformedDocument,
    });
  })
);

/**
 * POST /api/legal/documents
 * Create a new legal document
 */
legalRouter.post(
  '/documents',
  [
    body('title').isString().notEmpty(),
    body('type').optional().isString(),
    body('content').optional().isString(),
    body('date').optional().isISO8601().toDate(),
    body('notes').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { title, type, content, date, notes } = (req as any).body;

    routeLogger.debug('Creating legal document', { title, type });

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      throw new ValidationError('title is required and must be a non-empty string');
    }

    const document = await prisma.legalDocument.create({
      data: {
        title: title.trim(),
        type: type || null,
        content: content || null,
        date: date ? new Date(date) : null,
        notes: notes || null,
      },
    });

    // Transform to match frontend expectations
    const transformedDocument = {
      id: document.id,
      title: document.title,
      type: document.type,
      content: document.content,
      date: document.date ? document.date.toISOString() : null,
      notes: document.notes,
      createdAt: document.createdAt.toISOString(),
      updatedAt: document.updatedAt.toISOString(),
    };

    routeLogger.info('Legal document created', { documentId: document.id });
    return res.status(201).json({
      data: transformedDocument,
      message: 'Legal document created successfully',
    });
  })
);

/**
 * PUT /api/legal/documents/:id
 * Update a legal document
 */
legalRouter.put(
  '/documents/:id',
  [
    param('id').isString().notEmpty(),
    body('title').optional().isString(),
    body('type').optional().isString(),
    body('content').optional().isString(),
    body('date').optional().isISO8601().toDate(),
    body('notes').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = (req as any).params;
    const { title, type, content, date, notes } = (req as any).body;

    routeLogger.debug(`Updating legal document: ${id}`);

    // Get existing document
    const existingDocument = await prisma.legalDocument.findUnique({
      where: { id },
    });

    if (!existingDocument) {
      throw new NotFoundError('Legal document', id);
    }

    // Validate title if provided
    if (title !== undefined && (typeof title !== 'string' || title.trim().length === 0)) {
      throw new ValidationError('title must be a non-empty string');
    }

    const updateData: any = {};
    if (title !== undefined) updateData.title = title.trim();
    if (type !== undefined) updateData.type = type || null;
    if (content !== undefined) updateData.content = content || null;
    if (date !== undefined) updateData.date = date ? new Date(date) : null;
    if (notes !== undefined) updateData.notes = notes || null;

    const document = await prisma.legalDocument.update({
      where: { id },
      data: updateData,
    });

    // Transform to match frontend expectations
    const transformedDocument = {
      id: document.id,
      title: document.title,
      type: document.type,
      content: document.content,
      date: document.date ? document.date.toISOString() : null,
      notes: document.notes,
      createdAt: document.createdAt.toISOString(),
      updatedAt: document.updatedAt.toISOString(),
    };

    routeLogger.info('Legal document updated', { documentId: id });
    return res.json({
      data: transformedDocument,
      message: 'Legal document updated successfully',
    });
  })
);

/**
 * DELETE /api/legal/documents/:id
 * Delete a legal document
 */
legalRouter.delete(
  '/documents/:id',
  [
    param('id').isString().notEmpty(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = (req as any).params;

    routeLogger.debug(`Deleting legal document: ${id}`);

    // Get existing document
    const existingDocument = await prisma.legalDocument.findUnique({
      where: { id },
    });

    if (!existingDocument) {
      throw new NotFoundError('Legal document', id);
    }

    await prisma.legalDocument.delete({
      where: { id },
    });

    routeLogger.info('Legal document deleted', { documentId: id });
    return res.json({
      message: 'Legal document deleted successfully',
    });
  })
);

