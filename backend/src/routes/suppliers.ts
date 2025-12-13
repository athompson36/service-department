import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { validateSupplier } from "../utils/validation";

export const suppliersRouter = Router();

/**
 * GET /api/suppliers
 * List all suppliers
 */
suppliersRouter.get("/", async (_req: Request, res: Response) => {
  try {
    const suppliers = await prisma.supplier.findMany({
      include: {
        _count: {
          select: {
            supplierParts: true,
            purchaseOrders: true,
            supplierInvoices: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    res.json({ data: suppliers });
  } catch (error: any) {
    console.error("Error fetching suppliers:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch suppliers",
      },
    });
  }
});

/**
 * GET /api/suppliers/:id
 * Get a single supplier by ID
 */
suppliersRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        supplierParts: {
          include: {
            part: {
              select: {
                id: true,
                name: true,
                category: true,
              },
            },
          },
          take: 10, // Limit to recent parts
        },
        _count: {
          select: {
            supplierParts: true,
            purchaseOrders: true,
            supplierInvoices: true,
          },
        },
      },
    });

    if (!supplier) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier not found",
        },
      });
    }

    res.json({ data: supplier });
  } catch (error: any) {
    console.error("Error fetching supplier:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch supplier",
      },
    });
  }
});

/**
 * POST /api/suppliers
 * Create a new supplier
 */
suppliersRouter.post("/", async (req: Request, res: Response) => {
  try {
    const { name, contactEmail, contactPhone, apiConfigJson } = req.body;

    // Validation using validation utility
    const validation = validateSupplier(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          details: validation.errors,
        },
      });
    }

    const supplier = await prisma.supplier.create({
      data: {
        name: name.trim(),
        contactEmail: contactEmail?.trim() || null,
        contactPhone: contactPhone?.trim() || null,
        apiConfigJson: apiConfigJson || null,
      },
    });

    res.status(201).json({ data: supplier });
  } catch (error: any) {
    console.error("Error creating supplier:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create supplier",
      },
    });
  }
});

/**
 * PUT /api/suppliers/:id
 * Update a supplier
 */
suppliersRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, contactEmail, contactPhone, apiConfigJson } = req.body;

    // Check if supplier exists
    const existing = await prisma.supplier.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier not found",
        },
      });
    }

    // Build update object
    const data: any = {};
    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length === 0) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Supplier name cannot be empty",
          },
        });
      }
      data.name = name.trim();
    }
    if (contactEmail !== undefined) data.contactEmail = contactEmail?.trim() || null;
    if (contactPhone !== undefined) data.contactPhone = contactPhone?.trim() || null;
    if (apiConfigJson !== undefined) data.apiConfigJson = apiConfigJson;

    const supplier = await prisma.supplier.update({
      where: { id },
      data,
    });

    res.json({ data: supplier });
  } catch (error: any) {
    console.error("Error updating supplier:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update supplier",
      },
    });
  }
});

/**
 * DELETE /api/suppliers/:id
 * Delete a supplier
 */
suppliersRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            supplierParts: true,
            purchaseOrders: true,
            supplierInvoices: true,
          },
        },
      },
    });

    if (!supplier) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier not found",
        },
      });
    }

    // Check if supplier is in use
    const totalUsage =
      supplier._count.supplierParts +
      supplier._count.purchaseOrders +
      supplier._count.supplierInvoices;

    if (totalUsage > 0) {
      return res.status(409).json({
        error: {
          code: "IN_USE",
          message: `Cannot delete supplier: it has ${supplier._count.supplierParts} parts, ${supplier._count.purchaseOrders} purchase orders, and ${supplier._count.supplierInvoices} invoices`,
        },
      });
    }

    await prisma.supplier.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting supplier:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete supplier",
      },
    });
  }
});

