/**
 * Parts Import API Routes
 * Handles importing parts from suppliers
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import multer from 'multer';
import {
  importPartsFromCSV,
  importPartsFromExcel,
  importPartsFromSupplierAPI,
} from '../services/partsImportService';

const importRouter = Router();
const routeLogger = logger.withContext('PartsImportRoutes');

// Apply authentication to all routes
importRouter.use(requireAuth);

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
});

/**
 * POST /api/parts-import/csv
 * Import parts from CSV file
 */
importRouter.post(
  '/csv',
  upload.single('file'),
  [
    body('supplierId').optional().isString(),
    body('skipHeader').optional().isBoolean(),
    body('delimiter').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.file) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'CSV file is required',
        },
      });
    }

    const { supplierId, skipHeader, delimiter } = req.body;

    const result = await importPartsFromCSV(
      req.file.buffer,
      supplierId,
      {
        skipHeader,
        delimiter,
      }
    );

    routeLogger.info('CSV import completed', {
      userId: req.user?.id,
      supplierId,
      imported: result.imported,
      updated: result.updated,
      errors: result.errors.length,
    });

    return res.json({
      data: result,
    });
  })
);

/**
 * POST /api/parts-import/excel
 * Import parts from Excel file
 */
importRouter.post(
  '/excel',
  upload.single('file'),
  [
    body('supplierId').optional().isString(),
    body('sheetName').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.file) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Excel file is required',
        },
      });
    }

    const { supplierId, sheetName } = req.body;

    const result = await importPartsFromExcel(
      req.file.buffer,
      supplierId,
      sheetName
    );

    routeLogger.info('Excel import completed', {
      userId: req.user?.id,
      supplierId,
      imported: result.imported,
      updated: result.updated,
      errors: result.errors.length,
    });

    return res.json({
      data: result,
    });
  })
);

/**
 * POST /api/parts-import/supplier/:supplierId/api
 * Import parts from supplier API
 */
importRouter.post(
  '/supplier/:supplierId/api',
  [
    param('supplierId').isString().notEmpty(),
    body('endpoint').optional().isString().isURL(),
    body('authToken').optional().isString(),
    body('format').optional().isIn(['json', 'xml']),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { supplierId } = req.params;
    const { endpoint, authToken, format } = req.body;

    const result = await importPartsFromSupplierAPI(supplierId, {
      endpoint,
      authToken,
      format: format || 'json',
    });

    routeLogger.info('Supplier API import completed', {
      userId: req.user?.id,
      supplierId,
      imported: result.imported,
      updated: result.updated,
      errors: result.errors.length,
    });

    return res.json({
      data: result,
    });
  })
);

export default importRouter;

