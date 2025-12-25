/**
 * Vendor Material Import Routes
 * Handles importing vendor material lists with AI-powered categorization and processing
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';
import { importVendorMaterialList } from '../services/vendorMaterialImportService';

export const vendorMaterialImportRouter = Router();
const routeLogger = logger.withContext('VendorMaterialImportRoute');

// All routes require authentication and admin access
vendorMaterialImportRouter.use(authenticateApiKey);
vendorMaterialImportRouter.use(requireAdmin);

// Configure multer for file uploads
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req: any, file: any, cb: any) => {
    cb(null, uploadsDir);
  },
  filename: (req: any, file: any, cb: any) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext);
    const safeName = baseName.replace(/[^a-zA-Z0-9]/g, '_');
    cb(null, `vendor-import-${safeName}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req: any, file: any, cb: multer.FileFilterCallback) => {
  const allowedMimes = [
    'text/csv',
    'text/plain',
    'application/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  ];
  
  const fileExt = path.extname(file.originalname).toLowerCase();
  const allowedExtensions = ['.csv', '.xls', '.xlsx'];
  
  if (allowedMimes.includes(file.mimetype) || allowedExtensions.includes(fileExt)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} (${fileExt}) not allowed. Allowed types: CSV, Excel.`));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
  },
});

/**
 * POST /api/vendor-material-import/import
 * Import vendor material list with AI-powered processing
 */
vendorMaterialImportRouter.post(
  '/import',
  upload.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!(req as any).file) {
      throw new ValidationError('File is required');
    }

    const { supplierId, skipHeader, delimiter, sheetName, autoResolveClarifications } = req.body;

    if (!supplierId) {
      throw new ValidationError('supplierId is required');
    }

    routeLogger.info('Vendor material import requested', {
      userId: req.user?.id,
      supplierId,
      filename: (req as any).file.originalname,
    });

    // Determine file type
    const fileExt = path.extname((req as any).file.originalname).toLowerCase();
    const fileType = fileExt === '.csv' ? 'csv' : 'excel';

    // Read file content
    const fileContent = fs.readFileSync((req as any).file.path);

    // Import with AI processing
    const result = await importVendorMaterialList(fileContent, supplierId, {
      fileType,
      skipHeader: skipHeader === 'true' || skipHeader === true,
      delimiter: delimiter || ',',
      sheetName,
      autoResolveClarifications: autoResolveClarifications === 'true' || autoResolveClarifications === true,
    });

    // Clean up uploaded file
    try {
      fs.unlinkSync((req as any).file.path);
    } catch (error) {
      routeLogger.warn('Failed to delete uploaded file', { path: (req as any).file.path });
    }

    routeLogger.info('Vendor material import completed', {
      supplierId,
      imported: result.imported,
      updated: result.updated,
      errors: result.errors.length,
      clarifications: result.clarifications.length,
    });

    res.json({
      data: result,
    });
  })
);

/**
 * POST /api/vendor-material-import/resolve-clarifications
 * Resolve clarification requests by providing column mappings
 */
vendorMaterialImportRouter.post(
  '/resolve-clarifications',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { clarifications, mappings } = req.body;

    if (!clarifications || !Array.isArray(clarifications)) {
      throw new ValidationError('clarifications array is required');
    }

    if (!mappings || typeof mappings !== 'object') {
      throw new ValidationError('mappings object is required');
    }

    routeLogger.info('Resolving clarifications', {
      userId: req.user?.id,
      clarificationCount: clarifications.length,
    });

    // Return resolved mappings
    res.json({
      data: {
        mappings,
        resolved: true,
      },
    });
  })
);

