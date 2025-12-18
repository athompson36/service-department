import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";

export const supplierPartsRouter = Router();

/**
 * GET /api/supplier-parts
 * List supplier parts with optional filtering
 */
supplierPartsRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { supplierId, partId } = req.query;

    const where: any = {};
    if (supplierId) where.supplierId = supplierId as string;
    if (partId) where.partId = partId as string;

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

    res.json({ data: supplierParts });
  } catch (error: any) {
    console.error("Error fetching supplier parts:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch supplier parts",
      },
    });
  }
});

/**
 * GET /api/supplier-parts/:id
 * Get a single supplier part by ID
 */
supplierPartsRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const supplierPart = await prisma.supplierPart.findUnique({
      where: { id },
      include: {
        part: true,
        supplier: true,
      },
    });

    if (!supplierPart) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier part not found",
        },
      });
    }

    res.json({ data: supplierPart });
  } catch (error: any) {
    console.error("Error fetching supplier part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch supplier part",
      },
    });
  }
});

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

    const supplierPart = await prisma.supplierPart.create({
      data: {
        partId,
        supplierId,
        supplierSku: supplierSku.trim(),
        supplierDescription: supplierDescription?.trim() || null,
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

    res.status(201).json({ data: supplierPart });
  } catch (error: any) {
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
supplierPartsRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if supplier part exists
    const existing = await prisma.supplierPart.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier part not found",
        },
      });
    }

    // Build update object
    const data: any = {};
    if (updateData.supplierSku !== undefined) data.supplierSku = updateData.supplierSku.trim();
    if (updateData.supplierDescription !== undefined) data.supplierDescription = updateData.supplierDescription?.trim() || null;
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

    res.json({ data: supplierPart });
  } catch (error: any) {
    console.error("Error updating supplier part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update supplier part",
      },
    });
  }
});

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
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier part not found",
        },
      });
    }

    await prisma.supplierPart.delete({
      where: { id },
    });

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










