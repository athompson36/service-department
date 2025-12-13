import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { generatePONumber, calculatePOTotal } from "../services/purchaseOrderService";

export const purchaseOrdersRouter = Router();

/**
 * GET /api/purchase-orders
 * List all purchase orders with optional filtering
 */
purchaseOrdersRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { supplierId, jobId, status, limit } = req.query;

    const where: any = {};
    if (supplierId) where.supplierId = supplierId as string;
    if (jobId) where.jobId = jobId as string;
    if (status) where.status = status as string;

    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        job: {
          select: {
            id: true,
            jobNumber: true,
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        supplierInvoices: {
          select: {
            id: true,
            invoiceNumber: true,
            amount: true,
            status: true,
          },
        },
        _count: {
          select: {
            jobMaterials: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit ? parseInt(limit as string) : undefined,
    });

    res.json({ data: purchaseOrders });
  } catch (error: any) {
    console.error("Error fetching purchase orders:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch purchase orders",
      },
    });
  }
});

/**
 * GET /api/purchase-orders/:id
 * Get a single purchase order by ID
 */
purchaseOrdersRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: true,
        job: {
          include: {
            customer: true,
          },
        },
        supplierInvoices: true,
        jobMaterials: {
          include: {
            part: true,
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

    if (!purchaseOrder) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Purchase order not found",
        },
      });
    }

    res.json({ data: purchaseOrder });
  } catch (error: any) {
    console.error("Error fetching purchase order:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch purchase order",
      },
    });
  }
});

/**
 * POST /api/purchase-orders
 * Create a new purchase order
 */
purchaseOrdersRouter.post("/", async (req: Request, res: Response) => {
  try {
    const { supplierId, jobId, expectedAt, lineItems } = req.body;

    if (!supplierId) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "supplierId is required",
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

    // Verify job exists if provided
    if (jobId) {
      const job = await prisma.job.findUnique({
        where: { id: jobId },
      });

      if (!job) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Job not found",
          },
        });
      }
    }

    // Generate PO number
    const poNumber = await generatePONumber(jobId);

    // Calculate total cost if line items provided
    let totalCost = null;
    if (lineItems && Array.isArray(lineItems) && lineItems.length > 0) {
      totalCost = calculatePOTotal(lineItems);
    }

    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        supplierId,
        jobId: jobId || null,
        poNumber,
        status: "draft",
        expectedAt: expectedAt ? new Date(expectedAt) : null,
        totalCost: totalCost ? totalCost : null,
      },
      include: {
        supplier: true,
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    res.status(201).json({
      data: purchaseOrder,
      message: "Purchase order created successfully",
    });
  } catch (error: any) {
    console.error("Error creating purchase order:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to create purchase order",
      },
    });
  }
});

/**
 * POST /api/purchase-orders/:id/issue
 * Issue a purchase order (moves it to issued status)
 */
purchaseOrdersRouter.post("/:id/issue", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Purchase order not found",
        },
      });
    }

    if (purchaseOrder.status !== "draft") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Purchase order cannot be issued from status: ${purchaseOrder.status}`,
        },
      });
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: {
        status: "issued",
        issuedAt: new Date(),
      },
      include: {
        supplier: true,
        job: {
          select: {
            id: true,
            jobNumber: true,
          },
        },
      },
    });

    res.json({
      data: updated,
      message: "Purchase order issued successfully",
    });
  } catch (error: any) {
    console.error("Error issuing purchase order:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to issue purchase order",
      },
    });
  }
});

/**
 * POST /api/purchase-orders/:id/receive
 * Mark purchase order as received
 */
purchaseOrdersRouter.post("/:id/receive", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Purchase order not found",
        },
      });
    }

    if (purchaseOrder.status !== "issued") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Purchase order must be issued before receiving. Current status: ${purchaseOrder.status}`,
        },
      });
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: {
        status: "received",
        receivedAt: new Date(),
      },
    });

    res.json({
      data: updated,
      message: "Purchase order marked as received",
    });
  } catch (error: any) {
    console.error("Error receiving purchase order:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to mark purchase order as received",
      },
    });
  }
});

/**
 * POST /api/purchase-orders/:id/cancel
 * Cancel a purchase order
 */
purchaseOrdersRouter.post("/:id/cancel", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Purchase order not found",
        },
      });
    }

    if (purchaseOrder.status === "received") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: "Cannot cancel a received purchase order",
        },
      });
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: {
        status: "cancelled",
      },
    });

    res.json({
      data: updated,
      message: "Purchase order cancelled",
    });
  } catch (error: any) {
    console.error("Error cancelling purchase order:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to cancel purchase order",
      },
    });
  }
});

/**
 * PUT /api/purchase-orders/:id
 * Update a purchase order
 */
purchaseOrdersRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Purchase order not found",
        },
      });
    }

    // Only allow updates to draft purchase orders
    if (purchaseOrder.status !== "draft") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Only draft purchase orders can be updated. Current status: ${purchaseOrder.status}`,
        },
      });
    }

    const data: any = {};
    if (updateData.expectedAt !== undefined) data.expectedAt = updateData.expectedAt ? new Date(updateData.expectedAt) : null;
    if (updateData.totalCost !== undefined) data.totalCost = updateData.totalCost;
    if (updateData.jobId !== undefined) {
      // Verify job exists if provided
      if (updateData.jobId) {
        const job = await prisma.job.findUnique({
          where: { id: updateData.jobId },
        });
        if (!job) {
          return res.status(404).json({
            error: {
              code: "NOT_FOUND",
              message: "Job not found",
            },
          });
        }
      }
      data.jobId = updateData.jobId || null;
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data,
      include: {
        supplier: true,
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    res.json({ data: updated });
  } catch (error: any) {
    console.error("Error updating purchase order:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update purchase order",
      },
    });
  }
});

/**
 * DELETE /api/purchase-orders/:id
 * Delete a purchase order (only if draft)
 */
purchaseOrdersRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Purchase order not found",
        },
      });
    }

    // Only allow deletion of draft purchase orders
    if (purchaseOrder.status !== "draft") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Only draft purchase orders can be deleted. Current status: ${purchaseOrder.status}`,
        },
      });
    }

    await prisma.purchaseOrder.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting purchase order:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete purchase order",
      },
    });
  }
});

/**
 * GET /api/purchase-orders/:id/materials
 * Get all materials linked to this purchase order
 */
purchaseOrdersRouter.get("/:id/materials", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        jobMaterials: {
          include: {
            part: true,
            job: {
              select: {
                id: true,
                jobNumber: true,
                customer: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Purchase order not found",
        },
      });
    }

    res.json({ data: purchaseOrder.jobMaterials });
  } catch (error: any) {
    console.error("Error fetching purchase order materials:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch purchase order materials",
      },
    });
  }
});
