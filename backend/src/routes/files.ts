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

export const filesRouter = Router();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename: timestamp-random-originalname
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext);
    const safeName = baseName.replace(/[^a-zA-Z0-9]/g, '_');
    cb(null, `${safeName}-${uniqueSuffix}${ext}`);
  },
});

// File filter - allow common image and document types
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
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
  async (req: Request, res: Response) => {
    try {
      const { jobId } = req.params;
      const { description, uploadedBy, uploadedVia } = req.body;

      if (!req.file) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'No file uploaded',
          },
        });
      }

      // Verify job exists
      const job = await prisma.job.findUnique({
        where: { id: jobId },
      });

      if (!job) {
        // Clean up uploaded file
        fs.unlinkSync(req.file.path);
        return res.status(404).json({
          error: {
            code: 'NOT_FOUND',
            message: 'Job not found',
          },
        });
      }

      // Determine uploader
      const uploader = uploadedBy || (req.user ? req.user.id : 'customer');
      const via = uploadedVia || (req.user ? 'mobile_app' : 'intake_form');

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
          description: description || null,
        },
      });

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
    } catch (error: any) {
      // Clean up uploaded file if error occurred
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      console.error('Error uploading file:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: error.message || 'Failed to upload file',
        },
      });
    }
  }
);

/**
 * GET /api/files/jobs/:jobId
 * Get all files for a job
 * Requires authentication
 */
filesRouter.get('/jobs/:jobId', authenticateApiKey, requireStaff, async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;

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

    res.json({ data: files });
  } catch (error: any) {
    console.error('Error fetching files:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch files',
      },
    });
  }
});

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









