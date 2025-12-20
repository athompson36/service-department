import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { generatePONumber, calculatePOTotal } from "../services/purchaseOrderService";
import { authenticateApiKey, AuthenticatedRequest } from "../middleware/auth";
import { requireAdmin } from "../middleware/authorization";
import { validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";

export const purchaseOrdersRouter = Router();
const routeLogger = logger.withContext('PurchaseOrdersRoute');

/**
 * GET /api/purchase-orders
 * List all purchase orders with optional filtering
 */
purchaseOrdersRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  const { supplierId, jobId, status, limit } = req.query;
  
  routeLogger.debug('Fetching purchase orders', { supplierId, jobId, status, limit });

  const where: any = {};
  if (supplierId) {
    if (!validateId(supplierId as string)) {
      throw new ValidationError('Invalid supplier ID format');
    }
    where.supplierId = supplierId as string;
  }
  if (jobId) {
    if (!validateId(jobId as string)) {
      throw new ValidationError('Invalid job ID format');
    }
    where.jobId = jobId as string;
  }
  if (status) {
    where.status = sanitizeString(status as string, 50);
  }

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

  routeLogger.info(`Fetched ${purchaseOrders.length} purchase orders`);
  res.json({ data: purchaseOrders });
}));

/**
 * GET /api/purchase-orders/:id
 * Get a single purchase order by ID
 */
purchaseOrdersRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Fetching purchase order: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid purchase order ID format');
  }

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
    throw new NotFoundError('Purchase order', id);
  }

  routeLogger.info(`Fetched purchase order: ${id}`);
  res.json({ data: purchaseOrder });
}));

/**
 * POST /api/purchase-orders
 * Create a new purchase order
 */
purchaseOrdersRouter.post("/", asyncHandler(async (req: Request, res: Response) => {
  const { supplierId, jobId, expectedAt, lineItems } = req.body;
  
  routeLogger.debug('Creating purchase order', { supplierId, jobId });

  if (!supplierId) {
    throw new ValidationError('supplierId is required');
  }

  // Validate ID format
  if (!validateId(supplierId)) {
    throw new ValidationError('Invalid supplier ID format');
  }

  // Verify supplier exists
  const supplier = await prisma.supplier.findUnique({
    where: { id: supplierId },
  });

  if (!supplier) {
    throw new NotFoundError('Supplier', supplierId);
  }

  // Verify job exists if provided
  if (jobId) {
    if (!validateId(jobId)) {
      throw new ValidationError('Invalid job ID format');
    }
    
    const job = await prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new NotFoundError('Job', jobId);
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

  routeLogger.info(`Created purchase order: ${purchaseOrder.id}`);
  res.status(201).json({
    data: purchaseOrder,
    message: "Purchase order created successfully",
  });
}));

/**
 * POST /api/purchase-orders/:id/approve
 * Approve a purchase order (moves it to approved status, ready to issue)
 * Requires admin role
 */
purchaseOrdersRouter.post("/:id/approve", authenticateApiKey, requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Approving purchase order: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid purchase order ID format');
  }

  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id },
  });

  if (!purchaseOrder) {
    throw new NotFoundError('Purchase order', id);
  }

  if (purchaseOrder.status !== "draft") {
    throw new ValidationError(`Purchase order cannot be approved from status: ${purchaseOrder.status}`);
  }

  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: {
      status: "approved",
      approvedAt: new Date(),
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

  routeLogger.info(`Approved purchase order: ${id}`);
  res.json({
    data: updated,
    message: "Purchase order approved successfully",
  });
}));

/**
 * POST /api/purchase-orders/:id/issue
 * Issue a purchase order (moves it to issued status)
 * Requires approval first
 */
purchaseOrdersRouter.post("/:id/issue", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Issuing purchase order: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid purchase order ID format');
  }

  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id },
  });

  if (!purchaseOrder) {
    throw new NotFoundError('Purchase order', id);
  }

  // Allow issuing from either draft (legacy) or approved status
  if (purchaseOrder.status !== "draft" && purchaseOrder.status !== "approved") {
    throw new ValidationError(`Purchase order cannot be issued from status: ${purchaseOrder.status}`);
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

  routeLogger.info(`Issued purchase order: ${id}`);
  res.json({
    data: updated,
    message: "Purchase order issued successfully",
  });
}));

/**
 * POST /api/purchase-orders/:id/receive
 * Mark purchase order as received
 */
purchaseOrdersRouter.post("/:id/receive", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Receiving purchase order: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid purchase order ID format');
  }

  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id },
  });

  if (!purchaseOrder) {
    throw new NotFoundError('Purchase order', id);
  }

  if (purchaseOrder.status !== "issued") {
    throw new ValidationError(`Purchase order must be issued before receiving. Current status: ${purchaseOrder.status}`);
  }

  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: {
      status: "received",
      receivedAt: new Date(),
    },
  });

  routeLogger.info(`Received purchase order: ${id}`);
  res.json({
    data: updated,
    message: "Purchase order marked as received",
  });
}));

/**
 * POST /api/purchase-orders/:id/cancel
 * Cancel a purchase order
 */
purchaseOrdersRouter.post("/:id/cancel", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Cancelling purchase order: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid purchase order ID format');
  }

  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id },
  });

  if (!purchaseOrder) {
    throw new NotFoundError('Purchase order', id);
  }

  if (purchaseOrder.status === "received") {
    throw new ValidationError('Cannot cancel a received purchase order');
  }

  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: {
      status: "cancelled",
    },
  });

  routeLogger.info(`Cancelled purchase order: ${id}`);
  res.json({
    data: updated,
    message: "Purchase order cancelled",
  });
}));

/**
 * PUT /api/purchase-orders/:id
 * Update a purchase order
 */
purchaseOrdersRouter.put("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  const updateData = req.body;
  
  routeLogger.debug(`Updating purchase order: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid purchase order ID format');
  }

  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id },
  });

  if (!purchaseOrder) {
    throw new NotFoundError('Purchase order', id);
  }

  // Only allow updates to draft purchase orders
  if (purchaseOrder.status !== "draft") {
    throw new ValidationError(`Only draft purchase orders can be updated. Current status: ${purchaseOrder.status}`);
  }

  const data: any = {};
  if (updateData.expectedAt !== undefined) data.expectedAt = updateData.expectedAt ? new Date(updateData.expectedAt) : null;
  if (updateData.totalCost !== undefined) data.totalCost = updateData.totalCost;
  if (updateData.jobId !== undefined) {
    // Verify job exists if provided
    if (updateData.jobId) {
      if (!validateId(updateData.jobId)) {
        throw new ValidationError('Invalid job ID format');
      }
      const job = await prisma.job.findUnique({
        where: { id: updateData.jobId },
      });
      if (!job) {
        throw new NotFoundError('Job', updateData.jobId);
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

  routeLogger.info(`Updated purchase order: ${id}`);
  res.json({ data: updated });
}));

/**
 * DELETE /api/purchase-orders/:id
 * Delete a purchase order (only if draft)
 */
purchaseOrdersRouter.delete("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Deleting purchase order: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid purchase order ID format');
  }

  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id },
  });

  if (!purchaseOrder) {
    throw new NotFoundError('Purchase order', id);
  }

  // Only allow deletion of draft purchase orders
  if (purchaseOrder.status !== "draft") {
    throw new ValidationError(`Only draft purchase orders can be deleted. Current status: ${purchaseOrder.status}`);
  }

  await prisma.purchaseOrder.delete({
    where: { id },
  });

  routeLogger.info(`Deleted purchase order: ${id}`);
  res.status(204).send();
}));

/**
 * GET /api/purchase-orders/:id/materials
 * Get all materials linked to this purchase order
 */
purchaseOrdersRouter.get("/:id/materials", async (req: Request, res: Response) => {
  try {
    const { id } = (req as any).params;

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
