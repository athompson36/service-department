/**
 * File Upload/Download Routes
 * Handles file uploads for jobs, including customer uploads from intake form
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import prisma from '../lib/prisma';
import { authenticateApiKey, optionalAuthenticateApiKey } from '../middleware/auth';
import { requireStaff } from '../middleware/authorization';
import { validateId, sanitizeString } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, NotFoundError, ValidationError } from '../utils/errors';
import { validateFileUpload } from '../middleware/security';

export const filesRouter = Router();
const routeLogger = logger.withContext('FilesRoute');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file storage
const storage = multer.diskStorage({
  destination: (req: any, file: any, cb: any) => {
    cb(null, uploadsDir);
  },
  filename: (req: any, file: any, cb: any) => {
    // Generate unique filename: timestamp-random-originalname
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext);
    const safeName = baseName.replace(/[^a-zA-Z0-9]/g, '_');
    cb(null, `${safeName}-${uniqueSuffix}${ext}`);
  },
});

// File filter - allow common image and document types
const fileFilter = (req: Request, file: any, cb: multer.FileFilterCallback) => {
  const allowedMimes = [
    // Images
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    // Documents
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'text/plain',
    // CAD/Design files
    'application/octet-stream', // For .dwg, .dxf, etc.
  ];

  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} not allowed. Allowed types: images, PDF, Word, Excel, text files.`));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max file size
  },
});

/**
 * POST /api/files/jobs/:jobId/upload
 * Upload a file to a job
 * Requires authentication for staff/admin
 * Public endpoint for customer uploads (via intake form token)
 */
filesRouter.post(
  '/jobs/:jobId/upload',
  optionalAuthenticateApiKey,
  upload.single('file'),
  asyncHandler(async (req: Request, res: Response) => {
    const { jobId } = req.params;
    const { description, uploadedBy, uploadedVia } = req.body;
    
    routeLogger.debug(`Uploading file for job: ${jobId}`);

    if (!validateId(jobId)) {
      throw new ValidationError('Invalid job ID format');
    }

    if (!req.file) {
      throw new ValidationError('No file uploaded');
    }

    // Enhanced file validation
    const fileValidation = validateFileUpload(req.file);
    if (!fileValidation.valid) {
      // Clean up uploaded file
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      throw new ValidationError(fileValidation.error || 'File validation failed');
    }

    // Verify job exists
    const job = await prisma.job.findUnique({
      where: { id: jobId },
    });

  if (!job) {
    // Clean up uploaded file
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    throw new NotFoundError('Job', jobId);
  }

  // Determine uploader
  const uploader = uploadedBy ? sanitizeString(uploadedBy, 100) : ((req as any).user ? (req as any).user.id : 'customer');
  const via = uploadedVia ? sanitizeString(uploadedVia, 50) : ((req as any).user ? 'mobile_app' : 'intake_form');
  const sanitizedDescription = description ? sanitizeString(description, 1000) : null;

  // Create file record
  const fileRecord = await prisma.jobFile.create({
    data: {
      jobId,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      filePath: req.file.path,
      uploadedBy: uploader,
      uploadedVia: via,
      description: sanitizedDescription,
    },
  });

  routeLogger.info(`Uploaded file for job: ${jobId}`, { fileId: fileRecord.id });
  res.status(201).json({
    data: {
      id: fileRecord.id,
      fileName: fileRecord.fileName,
      originalName: fileRecord.originalName,
      mimeType: fileRecord.mimeType,
      fileSize: fileRecord.fileSize,
      uploadedBy: fileRecord.uploadedBy,
      uploadedVia: fileRecord.uploadedVia,
      description: fileRecord.description,
      createdAt: fileRecord.createdAt,
    },
  });
})
);

/**
 * GET /api/files/jobs/:jobId
 * Get all files for a job
 * Requires authentication
 */
filesRouter.get('/jobs/:jobId', authenticateApiKey, requireStaff, asyncHandler(async (req: Request, res: Response) => {
  const { jobId } = req.params;
  
  routeLogger.debug(`Fetching files for job: ${jobId}`);

  if (!validateId(jobId)) {
    throw new ValidationError('Invalid job ID format');
  }

  // Verify job exists
  const job = await prisma.job.findUnique({
    where: { id: jobId },
  });

  if (!job) {
    throw new NotFoundError('Job', jobId);
  }

  const files = await prisma.jobFile.findMany({
    where: { jobId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      fileName: true,
      originalName: true,
      mimeType: true,
      fileSize: true,
      uploadedBy: true,
      uploadedVia: true,
      description: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  routeLogger.info(`Fetched ${files.length} files for job: ${jobId}`);
  res.json({ data: files });
}));

/**
 * GET /api/files/:id/download
 * Download a file
 * Requires authentication
 */
filesRouter.get('/:id/download', authenticateApiKey, requireStaff, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const fileRecord = await prisma.jobFile.findUnique({
      where: { id },
    });

    if (!fileRecord) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'File not found',
        },
      });
    }

    // Check if file exists on filesystem
    if (!fs.existsSync(fileRecord.filePath)) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'File not found on server',
        },
      });
    }

    // Set headers for file download
    res.setHeader('Content-Type', fileRecord.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileRecord.originalName}"`);
    res.setHeader('Content-Length', fileRecord.fileSize.toString());

    // Stream file to response
    const fileStream = fs.createReadStream(fileRecord.filePath);
    fileStream.pipe(res);
  } catch (error: any) {
    console.error('Error downloading file:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to download file',
      },
    });
  }
});

/**
 * GET /api/files/:id/view
 * View a file (inline, for images/PDFs)
 * Requires authentication
 */
filesRouter.get('/:id/view', authenticateApiKey, requireStaff, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const fileRecord = await prisma.jobFile.findUnique({
      where: { id },
    });

    if (!fileRecord) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'File not found',
        },
      });
    }

    // Check if file exists on filesystem
    if (!fs.existsSync(fileRecord.filePath)) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'File not found on server',
        },
      });
    }

    // Set headers for inline viewing
    res.setHeader('Content-Type', fileRecord.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${fileRecord.originalName}"`);
    res.setHeader('Content-Length', fileRecord.fileSize.toString());

    // Stream file to response
    const fileStream = fs.createReadStream(fileRecord.filePath);
    fileStream.pipe(res);
  } catch (error: any) {
    console.error('Error viewing file:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to view file',
      },
    });
  }
});

/**
 * DELETE /api/files/:id
 * Delete a file
 * Requires admin authentication
 */
filesRouter.delete('/:id', authenticateApiKey, requireStaff, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const fileRecord = await prisma.jobFile.findUnique({
      where: { id },
    });

    if (!fileRecord) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'File not found',
        },
      });
    }

    // Delete file from filesystem
    if (fs.existsSync(fileRecord.filePath)) {
      fs.unlinkSync(fileRecord.filePath);
    }

    // Delete file record from database
    await prisma.jobFile.delete({
      where: { id },
    });

    res.json({ data: { message: 'File deleted successfully' } });
  } catch (error: any) {
    console.error('Error deleting file:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to delete file',
      },
    });
  }
});









