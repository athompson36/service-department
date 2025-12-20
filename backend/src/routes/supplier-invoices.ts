import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";

export const supplierInvoicesRouter = Router();
const routeLogger = logger.withContext('SupplierInvoicesRoute');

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
supplierInvoicesRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  const { supplierId, poId, status, limit } = req.query;
  
  routeLogger.debug('Fetching supplier invoices', { supplierId, poId, status, limit });

  const where: any = {};
  if (supplierId) {
    if (!validateId(supplierId as string)) {
      throw new ValidationError('Invalid supplier ID format');
    }
    where.supplierId = supplierId as string;
  }
  if (poId) {
    if (!validateId(poId as string)) {
      throw new ValidationError('Invalid purchase order ID format');
    }
    where.poId = poId as string;
  }
  if (status) {
    where.status = sanitizeString(status as string, 50);
  }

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
  const serializedInvoices = supplierInvoices.map((inv: any) => ({
    ...inv,
    amount: parseFloat(inv.amount.toString()),
  }));

  routeLogger.info(`Fetched ${serializedInvoices.length} supplier invoices`);
  res.json({ data: serializedInvoices });
}));

/**
 * GET /api/supplier-invoices/:id
 * Get a single supplier invoice by ID
 */
supplierInvoicesRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching supplier invoice: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier invoice ID format');
  }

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
    throw new NotFoundError('Supplier invoice', id);
  }

  routeLogger.info(`Fetched supplier invoice: ${id}`);
  res.json({ data: serializeSupplierInvoice(supplierInvoice) });
}));

/**
 * POST /api/supplier-invoices
 * Create a new supplier invoice
 */
supplierInvoicesRouter.post("/", asyncHandler(async (req: Request, res: Response) => {
  const { supplierId, poId, invoiceNumber, amount, dueDate } = req.body;
  
  routeLogger.debug('Creating supplier invoice', { supplierId, poId, invoiceNumber });

  if (!supplierId || !invoiceNumber || !amount || !dueDate) {
    throw new ValidationError('supplierId, invoiceNumber, amount, and dueDate are required');
  }

  // Validate ID formats
  if (!validateId(supplierId)) {
    throw new ValidationError('Invalid supplier ID format');
  }

  // Validate amount
  const invoiceAmount = parseFloat(amount);
  if (isNaN(invoiceAmount) || invoiceAmount <= 0) {
    throw new ValidationError('Amount must be a positive number');
  }

  // Validate dueDate
  const dueDateObj = new Date(dueDate);
  if (isNaN(dueDateObj.getTime())) {
    throw new ValidationError('Invalid dueDate format');
  }

  // Verify supplier exists
  const supplier = await prisma.supplier.findUnique({
    where: { id: supplierId },
  });

  if (!supplier) {
    throw new NotFoundError('Supplier', supplierId);
  }

  // Verify PO exists if provided
  if (poId) {
    if (!validateId(poId)) {
      throw new ValidationError('Invalid purchase order ID format');
    }
    
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: poId },
    });

    if (!po) {
      throw new NotFoundError('Purchase order', poId);
    }
  }

  // Sanitize invoice number
  const sanitizedInvoiceNumber = sanitizeString(invoiceNumber, 100);

  const supplierInvoice = await prisma.supplierInvoice.create({
    data: {
      supplierId,
      poId: poId || null,
      invoiceNumber: sanitizedInvoiceNumber,
      amount: invoiceAmount,
      dueDate: dueDateObj,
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

  routeLogger.info(`Created supplier invoice: ${supplierInvoice.id}`);
  res.status(201).json({
    data: serializeSupplierInvoice(supplierInvoice),
    message: "Supplier invoice created successfully",
  });
}));

/**
 * POST /api/supplier-invoices/:id/schedule
 * Schedule a supplier invoice for payment (moves it to scheduled status)
 */
supplierInvoicesRouter.post("/:id/schedule", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Scheduling supplier invoice: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier invoice ID format');
  }

  const supplierInvoice = await prisma.supplierInvoice.findUnique({
    where: { id },
  });

  if (!supplierInvoice) {
    throw new NotFoundError('Supplier invoice', id);
  }

  if (supplierInvoice.status !== "unpaid") {
    throw new ValidationError(`Supplier invoice cannot be scheduled from status: ${supplierInvoice.status}`);
  }

  const updated = await prisma.supplierInvoice.update({
    where: { id },
    data: {
      status: "scheduled",
    },
  });

  routeLogger.info(`Scheduled supplier invoice: ${id}`);
  res.json({
    data: serializeSupplierInvoice(updated),
    message: "Supplier invoice scheduled for payment",
  });
}));

/**
 * POST /api/supplier-invoices/:id/mark-paid
 * Mark supplier invoice as paid
 */
supplierInvoicesRouter.post("/:id/mark-paid", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { bankTransactionId } = req.body;
  
  routeLogger.debug(`Marking supplier invoice as paid: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier invoice ID format');
  }

  const supplierInvoice = await prisma.supplierInvoice.findUnique({
    where: { id },
  });

  if (!supplierInvoice) {
    throw new NotFoundError('Supplier invoice', id);
  }

  if (supplierInvoice.status === "paid") {
    throw new ValidationError('Supplier invoice is already marked as paid');
  }

  const sanitizedBankTransactionId = bankTransactionId ? sanitizeString(bankTransactionId, 100) : null;

  const updated = await prisma.supplierInvoice.update({
    where: { id },
    data: {
      status: "paid",
      linkToBankTransactionId: sanitizedBankTransactionId,
    },
  });

  routeLogger.info(`Marked supplier invoice as paid: ${id}`);
  res.json({
    data: serializeSupplierInvoice(updated),
    message: "Supplier invoice marked as paid",
  });
}));

/**
 * PUT /api/supplier-invoices/:id
 * Update a supplier invoice
 */
supplierInvoicesRouter.put("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const updateData = req.body;
  
  routeLogger.debug(`Updating supplier invoice: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier invoice ID format');
  }

  const supplierInvoice = await prisma.supplierInvoice.findUnique({
    where: { id },
  });

  if (!supplierInvoice) {
    throw new NotFoundError('Supplier invoice', id);
  }

  // Only allow updates to unpaid invoices
  if (supplierInvoice.status !== "unpaid") {
    throw new ValidationError(`Only unpaid supplier invoices can be updated. Current status: ${supplierInvoice.status}`);
  }

  const data: any = {};
  if (updateData.amount !== undefined) {
    const amount = parseFloat(updateData.amount);
    if (isNaN(amount) || amount <= 0) {
      throw new ValidationError('Amount must be a positive number');
    }
    data.amount = amount;
  }
  if (updateData.dueDate !== undefined) {
    const dueDate = new Date(updateData.dueDate);
    if (isNaN(dueDate.getTime())) {
      throw new ValidationError('Invalid dueDate format');
    }
    data.dueDate = dueDate;
  }
  if (updateData.poId !== undefined) {
    // Verify PO exists if provided
    if (updateData.poId) {
      if (!validateId(updateData.poId)) {
        throw new ValidationError('Invalid purchase order ID format');
      }
      const po = await prisma.purchaseOrder.findUnique({
        where: { id: updateData.poId },
      });
      if (!po) {
        throw new NotFoundError('Purchase order', updateData.poId);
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

  routeLogger.info(`Updated supplier invoice: ${id}`);
  res.json({ data: serializeSupplierInvoice(updated) });
}));

/**
 * DELETE /api/supplier-invoices/:id
 * Delete a supplier invoice (only if unpaid)
 */
supplierInvoicesRouter.delete("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Deleting supplier invoice: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier invoice ID format');
  }

  const supplierInvoice = await prisma.supplierInvoice.findUnique({
    where: { id },
  });

  if (!supplierInvoice) {
    throw new NotFoundError('Supplier invoice', id);
  }

  // Only allow deletion of unpaid invoices
  if (supplierInvoice.status !== "unpaid") {
    throw new ValidationError(`Only unpaid supplier invoices can be deleted. Current status: ${supplierInvoice.status}`);
  }

  await prisma.supplierInvoice.delete({
    where: { id },
  });

  routeLogger.info(`Deleted supplier invoice: ${id}`);
  res.status(204).send();
}));


