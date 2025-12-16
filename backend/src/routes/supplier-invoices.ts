import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";

export const supplierInvoicesRouter = Router();

/**
 * Helper function to serialize supplier invoice amounts from Decimal to number
 */
function serializeSupplierInvoice(invoice: any) {
  return {
    ...invoice,
    amount: parseFloat(invoice.amount.toString()),
  };
}

/**
 * GET /api/supplier-invoices
 * List all supplier invoices with optional filtering
 */
supplierInvoicesRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { supplierId, poId, status, limit } = req.query;

    const where: any = {};
    if (supplierId) where.supplierId = supplierId as string;
    if (poId) where.poId = poId as string;
    if (status) where.status = status as string;

    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where,
      select: {
        id: true,
        supplierId: true,
        poId: true,
        invoiceNumber: true,
        amount: true,
        dueDate: true,
        status: true,
        linkToBankTransactionId: true,
        quickbooksId: true,
        quickbooksSyncStatus: true,
        quickbooksSyncedAt: true,
        createdAt: true,
        updatedAt: true,
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        po: {
          select: {
            id: true,
            poNumber: true,
            job: {
              select: {
                id: true,
                jobNumber: true,
              },
            },
          },
        },
      },
      orderBy: {
        dueDate: "asc",
      },
      take: limit ? parseInt(limit as string) : undefined,
    });

    // Convert Decimal amounts to numbers for JSON serialization
    const serializedInvoices = supplierInvoices.map(inv => ({
      ...inv,
      amount: parseFloat(inv.amount.toString()),
    }));

    res.json({ data: serializedInvoices });
  } catch (error: any) {
    console.error("Error fetching supplier invoices:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch supplier invoices",
      },
    });
  }
});

/**
 * GET /api/supplier-invoices/:id
 * Get a single supplier invoice by ID
 */
supplierInvoicesRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const supplierInvoice = await prisma.supplierInvoice.findUnique({
      where: { id },
      include: {
        supplier: true,
        po: {
          include: {
            job: {
              include: {
                customer: true,
              },
            },
          },
        },
      },
    });

    if (!supplierInvoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier invoice not found",
        },
      });
    }

    res.json({ data: serializeSupplierInvoice(supplierInvoice) });
  } catch (error: any) {
    console.error("Error fetching supplier invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch supplier invoice",
      },
    });
  }
});

/**
 * POST /api/supplier-invoices
 * Create a new supplier invoice
 */
supplierInvoicesRouter.post("/", async (req: Request, res: Response) => {
  try {
    const { supplierId, poId, invoiceNumber, amount, dueDate } = req.body;

    if (!supplierId || !invoiceNumber || !amount || !dueDate) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "supplierId, invoiceNumber, amount, and dueDate are required",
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

    // Verify PO exists if provided
    if (poId) {
      const po = await prisma.purchaseOrder.findUnique({
        where: { id: poId },
      });

      if (!po) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Purchase order not found",
          },
        });
      }
    }

    const supplierInvoice = await prisma.supplierInvoice.create({
      data: {
        supplierId,
        poId: poId || null,
        invoiceNumber,
        amount: parseFloat(amount),
        dueDate: new Date(dueDate),
        status: "unpaid",
      },
      include: {
        supplier: true,
        po: {
          include: {
            job: {
              select: {
                id: true,
                jobNumber: true,
              },
            },
          },
        },
      },
    });

    res.status(201).json({
      data: serializeSupplierInvoice(supplierInvoice),
      message: "Supplier invoice created successfully",
    });
  } catch (error: any) {
    console.error("Error creating supplier invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to create supplier invoice",
      },
    });
  }
});

/**
 * POST /api/supplier-invoices/:id/schedule
 * Schedule a supplier invoice for payment (moves it to scheduled status)
 */
supplierInvoicesRouter.post("/:id/schedule", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const supplierInvoice = await prisma.supplierInvoice.findUnique({
      where: { id },
    });

    if (!supplierInvoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier invoice not found",
        },
      });
    }

    if (supplierInvoice.status !== "unpaid") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Supplier invoice cannot be scheduled from status: ${supplierInvoice.status}`,
        },
      });
    }

    const updated = await prisma.supplierInvoice.update({
      where: { id },
      data: {
        status: "scheduled",
      },
    });

    res.json({
      data: serializeSupplierInvoice(updated),
      message: "Supplier invoice scheduled for payment",
    });
  } catch (error: any) {
    console.error("Error scheduling supplier invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to schedule supplier invoice",
      },
    });
  }
});

/**
 * POST /api/supplier-invoices/:id/mark-paid
 * Mark supplier invoice as paid
 */
supplierInvoicesRouter.post("/:id/mark-paid", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { bankTransactionId } = req.body;

    const supplierInvoice = await prisma.supplierInvoice.findUnique({
      where: { id },
    });

    if (!supplierInvoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier invoice not found",
        },
      });
    }

    if (supplierInvoice.status === "paid") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: "Supplier invoice is already marked as paid",
        },
      });
    }

    const updated = await prisma.supplierInvoice.update({
      where: { id },
      data: {
        status: "paid",
        linkToBankTransactionId: bankTransactionId || null,
      },
    });

    res.json({
      data: serializeSupplierInvoice(updated),
      message: "Supplier invoice marked as paid",
    });
  } catch (error: any) {
    console.error("Error marking supplier invoice as paid:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to mark supplier invoice as paid",
      },
    });
  }
});

/**
 * PUT /api/supplier-invoices/:id
 * Update a supplier invoice
 */
supplierInvoicesRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const supplierInvoice = await prisma.supplierInvoice.findUnique({
      where: { id },
    });

    if (!supplierInvoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier invoice not found",
        },
      });
    }

    // Only allow updates to unpaid invoices
    if (supplierInvoice.status !== "unpaid") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Only unpaid supplier invoices can be updated. Current status: ${supplierInvoice.status}`,
        },
      });
    }

    const data: any = {};
    if (updateData.amount !== undefined) data.amount = parseFloat(updateData.amount);
    if (updateData.dueDate !== undefined) data.dueDate = new Date(updateData.dueDate);
    if (updateData.poId !== undefined) {
      // Verify PO exists if provided
      if (updateData.poId) {
        const po = await prisma.purchaseOrder.findUnique({
          where: { id: updateData.poId },
        });
        if (!po) {
          return res.status(404).json({
            error: {
              code: "NOT_FOUND",
              message: "Purchase order not found",
            },
          });
        }
      }
      data.poId = updateData.poId || null;
    }

    const updated = await prisma.supplierInvoice.update({
      where: { id },
      data,
      include: {
        supplier: true,
        po: {
          include: {
            job: {
              select: {
                id: true,
                jobNumber: true,
              },
            },
          },
        },
      },
    });

    res.json({ data: serializeSupplierInvoice(updated) });
  } catch (error: any) {
    console.error("Error updating supplier invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update supplier invoice",
      },
    });
  }
});

/**
 * DELETE /api/supplier-invoices/:id
 * Delete a supplier invoice (only if unpaid)
 */
supplierInvoicesRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const supplierInvoice = await prisma.supplierInvoice.findUnique({
      where: { id },
    });

    if (!supplierInvoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Supplier invoice not found",
        },
      });
    }

    // Only allow deletion of unpaid invoices
    if (supplierInvoice.status !== "unpaid") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Only unpaid supplier invoices can be deleted. Current status: ${supplierInvoice.status}`,
        },
      });
    }

    await prisma.supplierInvoice.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting supplier invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete supplier invoice",
      },
    });
  }
});


