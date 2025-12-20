import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { asyncHandler } from "../utils/errors";
import { ValidationError, NotFoundError } from "../utils/errors";
import { logger } from "../utils/logger";
import { sanitizeString, validateId } from "../utils/validation";

const routeLogger = logger.withContext('SupplierPartsRoute');

export const supplierPartsRouter = Router();

/**
 * GET /api/supplier-parts
 * List supplier parts with optional filtering
 */
supplierPartsRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  const { supplierId, partId } = req.query;
  
  routeLogger.debug('Fetching supplier parts', { supplierId, partId });

  const where: any = {};
  if (supplierId) {
    if (!validateId(supplierId as string)) {
      throw new ValidationError('Invalid supplier ID format');
    }
    where.supplierId = supplierId as string;
  }
  if (partId) {
    if (!validateId(partId as string)) {
      throw new ValidationError('Invalid part ID format');
    }
    where.partId = partId as string;
  }

  const supplierParts = await prisma.supplierPart.findMany({
    where,
    include: {
      part: {
        select: {
          id: true,
          name: true,
          category: true,
          defaultUnit: true,
        },
      },
      supplier: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  routeLogger.info(`Fetched ${supplierParts.length} supplier parts`);
  res.json({ data: supplierParts });
}));

/**
 * GET /api/supplier-parts/:id
 * Get a single supplier part by ID
 */
supplierPartsRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching supplier part: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier part ID format');
  }

  const supplierPart = await prisma.supplierPart.findUnique({
    where: { id },
    include: {
      part: true,
      supplier: true,
    },
  });

  if (!supplierPart) {
    throw new NotFoundError('Supplier part', id);
  }

  routeLogger.info(`Fetched supplier part: ${id}`);
  res.json({ data: supplierPart });
}));

/**
 * POST /api/supplier-parts
 * Create a new supplier part relationship
 */
supplierPartsRouter.post("/", async (req: Request, res: Response) => {
  try {
    const {
      partId,
      supplierId,
      supplierSku,
      supplierDescription,
      lastCost,
      pricingJson,
      isActive,
    } = req.body;

    // Validation
    if (!partId || !supplierId || !supplierSku) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "partId, supplierId, and supplierSku are required",
        },
      });
    }

    // Verify part exists
    const part = await prisma.part.findUnique({
      where: { id: partId },
    });

    if (!part) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Part not found",
        },
      });
    }

    // Verify supplier exists
    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
    });

    if (!supplier) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier not found",
        },
      });
    }

    // Check for duplicate
    const existing = await prisma.supplierPart.findFirst({
      where: {
        partId,
        supplierId,
        supplierSku: supplierSku.trim(),
      },
    });

    if (existing) {
      return res.status(409).json({
        error: {
          code: "DUPLICATE",
          message: "Supplier part with this SKU already exists for this supplier",
        },
      });
    }

    // Sanitize inputs
    const sanitizedSku = sanitizeString(supplierSku, 100);
    const sanitizedDescription = supplierDescription ? sanitizeString(supplierDescription, 1000) : null;

    const supplierPart = await prisma.supplierPart.create({
      data: {
        partId,
        supplierId,
        supplierSku: sanitizedSku,
      supplierDescription: sanitizedDescription,
      lastCost: lastCost ? parseFloat(lastCost.toString()) : null,
      pricingJson: pricingJson || null,
      isActive: isActive !== false, // Default to true
    },
    include: {
      part: {
        select: {
          id: true,
          name: true,
          category: true,
        },
      },
      supplier: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  routeLogger.info(`Created supplier part: ${supplierPart.id}`);
  res.status(201).json({ data: supplierPart });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: {
          code: "DUPLICATE",
          message: "Supplier part with this SKU already exists for this supplier",
        },
      });
    }
    console.error("Error creating supplier part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create supplier part",
      },
    });
  }
});

/**
 * PUT /api/supplier-parts/:id
 * Update a supplier part
 */
supplierPartsRouter.put("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const updateData = req.body;
  
  routeLogger.debug(`Updating supplier part: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier part ID format');
  }

  // Check if supplier part exists
  const existing = await prisma.supplierPart.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError('Supplier part', id);
  }

  // Build update object
  const data: any = {};
  if (updateData.supplierSku !== undefined) data.supplierSku = sanitizeString(updateData.supplierSku, 100);
  if (updateData.supplierDescription !== undefined) data.supplierDescription = updateData.supplierDescription ? sanitizeString(updateData.supplierDescription, 1000) : null;
  if (updateData.lastCost !== undefined) data.lastCost = updateData.lastCost ? parseFloat(updateData.lastCost.toString()) : null;
  if (updateData.lastCostUpdatedAt !== undefined) data.lastCostUpdatedAt = updateData.lastCostUpdatedAt ? new Date(updateData.lastCostUpdatedAt) : null;
  if (updateData.pricingJson !== undefined) data.pricingJson = updateData.pricingJson;
  if (updateData.isActive !== undefined) data.isActive = updateData.isActive === true;

  const supplierPart = await prisma.supplierPart.update({
    where: { id },
    data,
    include: {
      part: {
        select: {
          id: true,
          name: true,
        },
      },
      supplier: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  routeLogger.info(`Updated supplier part: ${id}`);
  res.json({ data: supplierPart });
}));

/**
 * DELETE /api/supplier-parts/:id
 * Delete a supplier part relationship
 */
supplierPartsRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const supplierPart = await prisma.supplierPart.findUnique({
      where: { id },
    });

  if (!supplierPart) {
    throw new NotFoundError('Supplier part', id);
  }

  await prisma.supplierPart.delete({
    where: { id },
  });

  routeLogger.info(`Deleted supplier part: ${id}`);
  res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting supplier part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete supplier part",
      },
    });
  }
});










