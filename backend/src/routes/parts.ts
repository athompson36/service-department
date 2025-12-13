import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { validatePart } from "../utils/validation";

export const partsRouter = Router();

/**
 * GET /api/parts
 * List all parts with optional filtering
 */
partsRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { category, search, isCommon, isTruckStock } = req.query;

    const where: any = {};

    if (category) {
      where.category = category as string;
    }

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: "insensitive" } },
        { description: { contains: search as string, mode: "insensitive" } },
        { partNumber: { contains: search as string, mode: "insensitive" } },
      ];
    }

    if (isCommon !== undefined) {
      where.isCommon = isCommon === "true";
    }

    if (isTruckStock !== undefined) {
      where.isTruckStock = isTruckStock === "true";
    }

    const parts = await prisma.part.findMany({
      where,
      include: {
        _count: {
          select: {
            supplierParts: true,
            jobMaterials: true,
          },
        },
      },
      orderBy: [
        { isCommon: "desc" },
        { name: "asc" },
      ],
    });

    res.json({ data: parts });
  } catch (error: any) {
    console.error("Error fetching parts:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch parts",
      },
    });
  }
});

/**
 * GET /api/parts/categories
 * Get list of all part categories
 */
partsRouter.get("/categories", async (_req: Request, res: Response) => {
  try {
    const categories = await prisma.part.findMany({
      select: {
        category: true,
      },
      distinct: ["category"],
      orderBy: {
        category: "asc",
      },
    });

    res.json({
      data: categories.map((c) => c.category),
    });
  } catch (error: any) {
    console.error("Error fetching categories:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch categories",
      },
    });
  }
});

/**
 * GET /api/parts/most-used
 * Get most frequently used parts
 * Returns parts ordered by how many times they've been used in jobs
 */
partsRouter.get("/most-used", async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;

    // Get parts with usage counts, ordered by usage
    const parts = await prisma.part.findMany({
      include: {
        _count: {
          select: {
            jobMaterials: true,
          },
        },
        supplierParts: {
          select: {
            supplier: {
              select: {
                id: true,
                name: true,
              },
            },
            lastCost: true,
          },
          take: 1, // Get first supplier for quick reference
        },
      },
      orderBy: [
        {
          jobMaterials: {
            _count: "desc",
          },
        },
        {
          name: "asc",
        },
      ],
      take: limit,
    });

    // Calculate total usage count and format response
    const partsWithUsage = parts.map((part) => {
      const usageCount = part._count.jobMaterials;
      return {
        ...part,
        usageCount,
        hasUsage: usageCount > 0,
      };
    });

    // If no parts have been used yet, return empty array with helpful message
    const usedParts = partsWithUsage.filter((p) => p.hasUsage);

    res.json({
      data: usedParts,
      summary: {
        total: usedParts.length,
        message: usedParts.length === 0
          ? "No parts have been used in jobs yet. Usage statistics will appear here once materials are added to jobs."
          : undefined,
      },
    });
  } catch (error: any) {
    console.error("Error fetching most used parts:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch most used parts",
      },
    });
  }
});

/**
 * GET /api/parts/:id
 * Get a single part by ID
 */
partsRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const part = await prisma.part.findUnique({
      where: { id },
      include: {
        supplierParts: {
          include: {
            supplier: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        _count: {
          select: {
            jobMaterials: true,
          },
        },
      },
    });

    if (!part) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Part not found",
        },
      });
    }

    res.json({ data: part });
  } catch (error: any) {
    console.error("Error fetching part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch part",
      },
    });
  }
});

/**
 * POST /api/parts
 * Create a new part
 */
partsRouter.post("/", async (req: Request, res: Response) => {
  try {
    const {
      name,
      partNumber,
      category,
      description,
      defaultUnit,
      isCommon,
      isTruckStock,
      metadataJson,
    } = req.body;

    // Validation using validation utility
    const validation = validatePart(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          details: validation.errors,
        },
      });
    }

    // Check for duplicate part number if provided
    if (partNumber) {
      const existing = await prisma.part.findUnique({
        where: { partNumber },
      });

      if (existing) {
        return res.status(409).json({
          error: {
            code: "DUPLICATE",
            message: "Part with this part number already exists",
          },
        });
      }
    }

    const part = await prisma.part.create({
      data: {
        name: name.trim(),
        partNumber: partNumber?.trim() || null,
        category: category.trim(),
        description: description?.trim() || null,
        defaultUnit: defaultUnit?.trim() || "each",
        isCommon: isCommon === true,
        isTruckStock: isTruckStock === true,
        metadataJson: metadataJson || {},
      },
    });

    res.status(201).json({ data: part });
  } catch (error: any) {
    console.error("Error creating part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create part",
      },
    });
  }
});

/**
 * PUT /api/parts/:id
 * Update a part
 */
partsRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if part exists
    const existing = await prisma.part.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Part not found",
        },
      });
    }

    // Build update object
    const data: any = {};
    if (updateData.name !== undefined) data.name = updateData.name.trim();
    if (updateData.partNumber !== undefined) {
      const partNumber = updateData.partNumber?.trim() || null;
      // Check for duplicate if changing part number
      if (partNumber && partNumber !== existing.partNumber) {
        const duplicate = await prisma.part.findUnique({
          where: { partNumber },
        });
        if (duplicate) {
          return res.status(409).json({
            error: {
              code: "DUPLICATE",
              message: "Part with this part number already exists",
            },
          });
        }
      }
      data.partNumber = partNumber;
    }
    if (updateData.category !== undefined) data.category = updateData.category.trim();
    if (updateData.description !== undefined) data.description = updateData.description?.trim() || null;
    if (updateData.defaultUnit !== undefined) data.defaultUnit = updateData.defaultUnit.trim();
    if (updateData.isCommon !== undefined) data.isCommon = updateData.isCommon === true;
    if (updateData.isTruckStock !== undefined) data.isTruckStock = updateData.isTruckStock === true;
    if (updateData.metadataJson !== undefined) data.metadataJson = updateData.metadataJson;

    const part = await prisma.part.update({
      where: { id },
      data,
    });

    res.json({ data: part });
  } catch (error: any) {
    console.error("Error updating part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update part",
      },
    });
  }
});

/**
 * DELETE /api/parts/:id
 * Delete a part
 */
partsRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const part = await prisma.part.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            jobMaterials: true,
            supplierParts: true,
          },
        },
      },
    });

    if (!part) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Part not found",
        },
      });
    }

    // Check if part is in use
    if (part._count.jobMaterials > 0) {
      return res.status(409).json({
        error: {
          code: "IN_USE",
          message: `Cannot delete part: it is used in ${part._count.jobMaterials} job(s)`,
        },
      });
    }

    await prisma.part.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete part",
      },
    });
  }
});

