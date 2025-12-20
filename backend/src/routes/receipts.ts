/**
 * Receipt Routes
 * Handles receipt upload, OCR extraction, categorization, and assignment
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import prisma from '../lib/prisma';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import {
  extractReceiptData,
  categorizeReceipt,
  findReceiptAssignments,
  assignReceipt,
} from '../services/receiptService';
import { processReceiptEnhanced } from '../services/enhancedReceiptOCR';
import { validateId, sanitizeString } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, NotFoundError, ValidationError } from '../utils/errors';

export const receiptsRouter = Router();
const routeLogger = logger.withContext('ReceiptsRoute');

// All routes require authentication
receiptsRouter.use(authenticateApiKey);

// Create receipts upload directory
const receiptsDir = path.join(__dirname, '../../uploads/receipts');
if (!fs.existsSync(receiptsDir)) {
  fs.mkdirSync(receiptsDir, { recursive: true });
}

// Configure multer for receipt image uploads
const storage = multer.diskStorage({
  destination: (req: any, file: any, cb: any) => {
    cb(null, receiptsDir);
  },
  filename: (req: any, file: any, cb: any) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext);
    const safeName = baseName.replace(/[^a-zA-Z0-9]/g, '_');
    cb(null, `receipt-${safeName}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req: Request, file: any, cb: multer.FileFilterCallback) => {
  const allowedMimes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf',
  ];

  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} not allowed. Allowed types: JPEG, PNG, WebP, PDF.`));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
});

/**
 * POST /api/receipts/upload
 * Upload a receipt image and process it
 */
receiptsRouter.post('/upload', upload.single('receipt'), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!(req as any).file) {
    throw new ValidationError('Receipt image is required');
  }

  const { notes, jobId, category } = (req as any).body;
  const userId = req.user?.id;
  
  routeLogger.debug('Uploading receipt', { jobId, category });

  // Validate jobId if provided
  if (jobId) {
    if (!validateId(jobId)) {
      throw new ValidationError('Invalid job ID format');
    }
    const job = await prisma.job.findUnique({
      where: { id: jobId },
    });
    if (!job) {
      throw new NotFoundError('Job', jobId);
    }
  }

  // Sanitize inputs
  const sanitizedNotes = notes ? sanitizeString(notes, 1000) : null;
  const sanitizedCategory = category ? sanitizeString(category, 100) : null;

    // Extract receipt data using enhanced OCR with retry and confidence scoring
    let extractedData = null;
    let ocrText = null;
    let categorization = null;
    let confidence = 0;

    try {
      const enhancedResult = await processReceiptEnhanced((req as any).file.path, {
        maxRetries: 3,
        minConfidence: 60,
        enableCategorization: !category, // Only categorize if category not provided
      });

      extractedData = enhancedResult.extractedData;
      ocrText = enhancedResult.ocrText;
      categorization = enhancedResult.categorization;
      confidence = enhancedResult.confidence;

      if (enhancedResult.errors && enhancedResult.errors.length > 0) {
        routeLogger.warn('Receipt processing had errors', { errors: enhancedResult.errors });
      }

      if (enhancedResult.warnings && enhancedResult.warnings.length > 0) {
        routeLogger.warn('Receipt processing warnings', { warnings: enhancedResult.warnings });
      }

      // Use provided category if available
      if (category) {
        categorization = { category };
      }
    } catch (error: any) {
      routeLogger.warn('Error processing receipt (non-blocking)', { error: (error as Error).message });
      // Continue even if extraction fails
    }

    // Use provided category or AI categorization
    const finalCategory = sanitizedCategory || categorization?.category || null;

    // Create receipt record
    const receipt = await prisma.receipt.create({
      data: {
        imageUrl: `/api/receipts/${(req as any).file.filename}/view`,
        fileName: (req as any).file.filename,
        originalName: (req as any).file.originalname,
        mimeType: (req as any).file.mimetype,
        fileSize: (req as any).file.size,
        filePath: (req as any).file.path,
        ocrText: ocrText || null,
        extractedDataJson: extractedData ? (extractedData as any) : null,
        category: finalCategory,
        accountCode: categorization?.accountCode || null,
        taxDeductible: categorization?.taxDeductible !== false,
        categorizationNotes: categorization?.notes || null,
        assignedToJobId: jobId || null,
        assignedAt: jobId ? new Date() : null,
        status: extractedData ? (jobId ? 'assigned' : 'processed') : 'pending',
        processedAt: extractedData ? new Date() : null,
        categorizedAt: finalCategory ? new Date() : null,
        uploadedBy: userId || null,
        uploadedVia: 'mobile_app',
        notes: sanitizedNotes,
      },
    });

    routeLogger.info(`Receipt uploaded and processed: ${receipt.id}`);
    res.json({
      success: true,
      data: receipt,
      message: 'Receipt uploaded and processed successfully',
    });
})
);

/**
 * GET /api/receipts
 * List all receipts with filtering
 */
receiptsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status, category, assigned, limit, offset } = (req as any).query;

    const where: any = {};
    if (status) where.status = status;
    if (category) where.category = category;
    if (assigned === 'true') {
      where.OR = [
        { assignedToInvoiceId: { not: null } },
        { assignedToSupplierInvoiceId: { not: null } },
        { assignedToJobId: { not: null } },
      ];
    } else if (assigned === 'false') {
      where.assignedToInvoiceId = null;
      where.assignedToSupplierInvoiceId = null;
      where.assignedToJobId = null;
    }

    const receipts = await prisma.receipt.findMany({
      where,
      include: {
        assignedToInvoice: {
          select: {
            id: true,
            invoiceNumber: true,
            total: true,
          },
        },
        assignedToSupplierInvoice: {
          select: {
            id: true,
            invoiceNumber: true,
            amount: true,
          },
        },
        assignedToJob: {
          select: {
            id: true,
            jobNumber: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit ? parseInt(limit as string) : 50,
      skip: offset ? parseInt(offset as string) : 0,
    });

    res.json({
      success: true,
      data: receipts,
    });
  } catch (error: any) {
    console.error('Error fetching receipts:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to fetch receipts' },
    });
  }
});

/**
 * GET /api/receipts/:id
 * Get a specific receipt
 */
receiptsRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;

    const receipt = await prisma.receipt.findUnique({
      where: { id },
      include: {
        assignedToInvoice: true,
        assignedToSupplierInvoice: true,
        assignedToJob: true,
      },
    });

    if (!receipt) {
      return res.status(404).json({
        success: false,
        error: { message: 'Receipt not found' },
      });
    }

    res.json({
      success: true,
      data: receipt,
    });
  } catch (error: any) {
    console.error('Error fetching receipt:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to fetch receipt' },
    });
  }
});

/**
 * POST /api/receipts/:id/process
 * Re-process receipt OCR and categorization
 */
receiptsRouter.post('/:id/process', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;

    const receipt = await prisma.receipt.findUnique({
      where: { id },
    });

    if (!receipt) {
      return res.status(404).json({
        success: false,
        error: { message: 'Receipt not found' },
      });
    }

    if (!fs.existsSync(receipt.filePath)) {
      return res.status(404).json({
        success: false,
        error: { message: 'Receipt file not found on server' },
      });
    }

    // Extract and categorize
    const extractedData = await extractReceiptData(receipt.filePath);
    const categorization = await categorizeReceipt(extractedData);

    // Update receipt
    const updated = await prisma.receipt.update({
      where: { id },
      data: {
        extractedDataJson: extractedData as any,
        ocrText: JSON.stringify(extractedData, null, 2),
        category: categorization.category,
        accountCode: categorization.accountCode,
        taxDeductible: categorization.taxDeductible,
        categorizationNotes: categorization.notes,
        status: 'processed',
        processedAt: new Date(),
        categorizedAt: new Date(),
      },
    });

    res.json({
      success: true,
      data: updated,
      message: 'Receipt processed successfully',
    });
  } catch (error: any) {
    console.error('Error processing receipt:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to process receipt' },
    });
  }
});

/**
 * GET /api/receipts/:id/assignments
 * Find potential assignments for a receipt
 */
receiptsRouter.get('/:id/assignments', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;

    const assignments = await findReceiptAssignments(id);

    res.json({
      success: true,
      data: assignments,
    });
  } catch (error: any) {
    console.error('Error finding receipt assignments:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to find assignments' },
    });
  }
});

/**
 * POST /api/receipts/:id/assign
 * Assign receipt to invoice, supplier invoice, or job
 */
receiptsRouter.post('/:id/assign', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const { type, assignmentId } = (req as any).body;

    if (!type || !assignmentId) {
      return res.status(400).json({
        success: false,
        error: { message: 'type and assignmentId are required' },
      });
    }

    if (!['invoice', 'supplier-invoice', 'job'].includes(type)) {
      return res.status(400).json({
        success: false,
        error: { message: 'type must be invoice, supplier-invoice, or job' },
      });
    }

    const receipt = await assignReceipt(id, {
      type: type as 'invoice' | 'supplier-invoice' | 'job',
      id: assignmentId,
    });

    res.json({
      success: true,
      data: receipt,
      message: 'Receipt assigned successfully',
    });
  } catch (error: any) {
    console.error('Error assigning receipt:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to assign receipt' },
    });
  }
});

/**
 * GET /api/receipts/:id/image
 * Get receipt image
 */
receiptsRouter.get('/:id/image', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;

    const receipt = await prisma.receipt.findUnique({
      where: { id },
    });

    if (!receipt) {
      return res.status(404).json({
        success: false,
        error: { message: 'Receipt not found' },
      });
    }

    if (!fs.existsSync(receipt.filePath)) {
      return res.status(404).json({
        success: false,
        error: { message: 'Receipt file not found on server' },
      });
    }

    res.setHeader('Content-Type', receipt.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${receipt.originalName}"`);
    
    const fileStream = fs.createReadStream(receipt.filePath);
    fileStream.pipe(res);
  } catch (error: any) {
    console.error('Error serving receipt image:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to serve receipt image' },
    });
  }
});

/**
 * DELETE /api/receipts/:id
 * Delete a receipt
 */
receiptsRouter.delete('/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;

    const receipt = await prisma.receipt.findUnique({
      where: { id },
    });

    if (!receipt) {
      return res.status(404).json({
        success: false,
        error: { message: 'Receipt not found' },
      });
    }

    // Delete file from filesystem
    if (fs.existsSync(receipt.filePath)) {
      fs.unlinkSync(receipt.filePath);
    }

    // Delete receipt record
    await prisma.receipt.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Receipt deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting receipt:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to delete receipt' },
    });
  }
});





