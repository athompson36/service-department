import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { matchPaymentToInvoice, scheduleSupplierPaymentsForJob, calculateCashFlow } from "../services/paymentService";
import { asyncHandler } from "../utils/errors";
import { ValidationError, NotFoundError } from "../utils/errors";
import { logger } from "../utils/logger";
import { validateId, sanitizeString } from "../utils/validation";
import { authenticateApiKey, AuthenticatedRequest } from "../middleware/auth";
import { parsePaginationParams, createPaginatedResponse } from "../utils/pagination";

const routeLogger = logger.withContext('PaymentsRoute');

export const paymentsRouter = Router();

// Apply authentication to all routes
paymentsRouter.use(authenticateApiKey);

/**
 * GET /api/payments
 * List all payments (customer and supplier) with pagination
 */
paymentsRouter.get("/", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { type, startDate, endDate } = req.query;
  
  routeLogger.debug('Fetching payments list', { type, startDate, endDate });

  // Parse pagination
  const { skip, take, page, pageSize } = parsePaginationParams(req.query);

  const payments: any[] = [];

  // Fetch customer payments (from invoices)
  if (!type || type === 'customer' || type === 'all') {
    const invoiceWhere: any = {
      status: 'paid',
    };

    if (startDate || endDate) {
      invoiceWhere.paidAt = {};
      if (startDate) invoiceWhere.paidAt.gte = new Date(startDate as string);
      if (endDate) invoiceWhere.paidAt.lte = new Date(endDate as string);
    }

    // Fetch all customer payments (we'll paginate after combining)
    const paidInvoices = await prisma.invoice.findMany({
      where: invoiceWhere,
      include: {
        job: {
          include: {
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        paidAt: 'desc',
      },
    });

    for (const invoice of paidInvoices) {
      payments.push({
        id: `customer_${invoice.id}`,
        type: 'customer',
        amount: parseFloat(invoice.total.toString()),
        invoiceNumber: invoice.invoiceNumber,
        customerName: invoice.job?.customer?.name || null,
        paymentMethod: null, // Not stored in invoice model
        paymentDate: invoice.paidAt?.toISOString() || null,
        createdAt: invoice.createdAt.toISOString(),
        invoiceId: invoice.id,
        jobId: invoice.jobId,
      });
    }
  }

  // Fetch supplier payments (from supplier invoices)
  if (!type || type === 'supplier' || type === 'all') {
    const supplierWhere: any = {
      status: 'paid',
    };

    if (startDate || endDate) {
      supplierWhere.updatedAt = {};
      if (startDate) supplierWhere.updatedAt.gte = new Date(startDate as string);
      if (endDate) supplierWhere.updatedAt.lte = new Date(endDate as string);
    }

    // Fetch all supplier payments (we'll paginate after combining)
    const paidSupplierInvoices = await prisma.supplierInvoice.findMany({
      where: supplierWhere,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        po: {
          include: {
            job: {
              include: {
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
      orderBy: {
        updatedAt: 'desc',
      },
    });

    for (const supplierInvoice of paidSupplierInvoices) {
      payments.push({
        id: `supplier_${supplierInvoice.id}`,
        type: 'supplier',
        amount: parseFloat(supplierInvoice.amount.toString()),
        invoiceNumber: supplierInvoice.invoiceNumber,
        customerName: supplierInvoice.po?.job?.customer?.name || null,
        paymentMethod: null,
        paymentDate: supplierInvoice.updatedAt.toISOString(),
        createdAt: supplierInvoice.createdAt.toISOString(),
        supplierInvoiceId: supplierInvoice.id,
        supplierId: supplierInvoice.supplierId,
        supplierName: supplierInvoice.supplier.name,
      });
    }
  }

  // Sort by payment date descending
  payments.sort((a, b) => {
    const dateA = new Date(a.paymentDate || a.createdAt).getTime();
    const dateB = new Date(b.paymentDate || b.createdAt).getTime();
    return dateB - dateA;
  });

  // Get total count before pagination
  const total = payments.length;

  // Apply pagination
  const paginatedPayments = payments.slice(skip, skip + take);

  routeLogger.info(`Fetched ${paginatedPayments.length} payments (${total} total)`);
  res.json(createPaginatedResponse(paginatedPayments, page, pageSize, total));
}));

/**
 * GET /api/payments/:id
 * Get a specific payment by ID
 */
paymentsRouter.get("/:id", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching payment: ${id}`);

  if (!id) {
    throw new ValidationError('Payment ID is required');
  }

  // Check if it's a customer or supplier payment
  if (id.startsWith('customer_')) {
    const invoiceId = id.replace('customer_', '');
    
    if (!validateId(invoiceId)) {
      throw new ValidationError('Invalid payment ID format');
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        job: {
          include: {
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!invoice || invoice.status !== 'paid') {
      throw new NotFoundError('Payment', id);
    }

    res.json({
      data: {
        id: `customer_${invoice.id}`,
        type: 'customer',
        amount: parseFloat(invoice.total.toString()),
        invoiceNumber: invoice.invoiceNumber,
        customerName: invoice.job?.customer?.name || null,
        paymentMethod: null,
        paymentDate: invoice.paidAt?.toISOString() || null,
        createdAt: invoice.createdAt.toISOString(),
        invoiceId: invoice.id,
        jobId: invoice.jobId,
      },
    });
  } else if (id.startsWith('supplier_')) {
    const supplierInvoiceId = id.replace('supplier_', '');
    
    if (!validateId(supplierInvoiceId)) {
      throw new ValidationError('Invalid payment ID format');
    }

    const supplierInvoice = await prisma.supplierInvoice.findUnique({
      where: { id: supplierInvoiceId },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        po: {
          include: {
            job: {
              include: {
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

    if (!supplierInvoice || supplierInvoice.status !== 'paid') {
      throw new NotFoundError('Payment', id);
    }

    res.json({
      data: {
        id: `supplier_${supplierInvoice.id}`,
        type: 'supplier',
        amount: parseFloat(supplierInvoice.amount.toString()),
        invoiceNumber: supplierInvoice.invoiceNumber,
        customerName: supplierInvoice.po?.job?.customer?.name || null,
        paymentMethod: null,
        paymentDate: supplierInvoice.updatedAt.toISOString(),
        createdAt: supplierInvoice.createdAt.toISOString(),
        supplierId: supplierInvoice.supplierId,
        supplierName: supplierInvoice.supplier.name,
      },
    });
  } else {
    // Try as direct ID (backward compatibility)
    throw new ValidationError('Invalid payment ID format. Must start with "customer_" or "supplier_"');
  }
}));

/**
 * POST /api/payments
 * Create a new payment (customer or supplier)
 */
paymentsRouter.post("/", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { type, invoiceId, supplierInvoiceId, amount, paymentMethod, notes, bankTransactionId } = req.body;
  
  routeLogger.debug('Creating payment', { type, invoiceId, supplierInvoiceId, amount });

  if (!type || (type !== 'customer' && type !== 'supplier')) {
    throw new ValidationError('type must be "customer" or "supplier"');
  }

  if (type === 'customer') {
    if (!invoiceId || !amount) {
      throw new ValidationError('invoiceId and amount are required for customer payments');
    }

    if (!validateId(invoiceId)) {
      throw new ValidationError('Invalid invoice ID format');
    }

    const paymentAmount = parseFloat(amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      throw new ValidationError('Amount must be a positive number');
    }

    // Use existing customer payment endpoint logic
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        job: {
          include: {
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundError('Invoice', invoiceId);
    }

    if (invoice.status === "paid") {
      throw new ValidationError('Invoice is already paid');
    }

    // Match payment to invoice
    const matchResult = await matchPaymentToInvoice(invoiceId, paymentAmount);

    // If invoice is fully paid, schedule supplier payments for the job
    let scheduledPayments = null;
    if (matchResult.remainingBalance <= 0.01) {
      try {
        scheduledPayments = await scheduleSupplierPaymentsForJob(invoice.jobId);
      } catch (error: any) {
        routeLogger.warn('Error scheduling supplier payments', { error: error.message });
      }
    }

    // Create bank transaction record if provided
    let bankTransaction = null;
    if (bankTransactionId) {
      bankTransaction = await prisma.bankTransaction.create({
        data: {
          externalId: bankTransactionId,
          accountId: "default", // TODO: Get from request or config
          amount: paymentAmount,
          type: "credit",
          postedAt: new Date(),
          description: `Payment for invoice ${invoice.invoiceNumber}`,
          matchedInvoiceId: invoiceId,
        },
      });
    }

    const updatedInvoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        job: {
          include: {
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    routeLogger.info('Customer payment created', { invoiceId, amount: paymentAmount });
    res.status(201).json({
      data: {
        id: `customer_${invoiceId}`,
        type: 'customer',
        amount: paymentAmount,
        invoiceNumber: updatedInvoice?.invoiceNumber || invoice.invoiceNumber,
        customerName: updatedInvoice?.job?.customer?.name || null,
        paymentMethod: paymentMethod || null,
        paymentDate: updatedInvoice?.paidAt?.toISOString() || new Date().toISOString(),
        createdAt: updatedInvoice?.createdAt.toISOString() || new Date().toISOString(),
        invoiceId,
        jobId: invoice.jobId,
        matchResult,
        scheduledPayments,
        bankTransaction,
      },
      message: "Payment created successfully",
    });
  } else {
    // Supplier payment
    if (!supplierInvoiceId || !amount) {
      throw new ValidationError('supplierInvoiceId and amount are required for supplier payments');
    }

    if (!validateId(supplierInvoiceId)) {
      throw new ValidationError('Invalid supplier invoice ID format');
    }

    const paymentAmount = parseFloat(amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      throw new ValidationError('Amount must be a positive number');
    }

    const supplierInvoice = await prisma.supplierInvoice.findUnique({
      where: { id: supplierInvoiceId },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        po: {
          include: {
            job: {
              include: {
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

    if (!supplierInvoice) {
      throw new NotFoundError('Supplier invoice', supplierInvoiceId);
    }

    if (supplierInvoice.status === "paid") {
      throw new ValidationError('Supplier invoice is already paid');
    }

    // Update supplier invoice to paid
    const updated = await prisma.supplierInvoice.update({
      where: { id: supplierInvoiceId },
      data: {
        status: 'paid',
        updatedAt: new Date(),
      },
    });

    routeLogger.info('Supplier payment created', { supplierInvoiceId, amount: paymentAmount });
    res.status(201).json({
      data: {
        id: `supplier_${supplierInvoiceId}`,
        type: 'supplier',
        amount: paymentAmount,
        invoiceNumber: updated.invoiceNumber,
        customerName: supplierInvoice.po?.job?.customer?.name || null,
        paymentMethod: paymentMethod || null,
        paymentDate: updated.updatedAt.toISOString(),
        createdAt: updated.createdAt.toISOString(),
        supplierInvoiceId,
        supplierId: supplierInvoice.supplierId,
        supplierName: supplierInvoice.supplier.name,
      },
      message: "Supplier payment created successfully",
    });
  }
}));

/**
 * PUT /api/payments/:id
 * Update a payment (limited - mainly for notes/payment method)
 */
paymentsRouter.put("/:id", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { paymentMethod, notes } = req.body;
  
  routeLogger.debug(`Updating payment: ${id}`);

  if (!id) {
    throw new ValidationError('Payment ID is required');
  }

  // For now, payments are mostly immutable except for metadata
  // We can update bank transaction metadata if it exists
  // This is a placeholder - actual implementation depends on requirements
  
  throw new ValidationError('Payment updates are not yet fully supported. Payments are generally immutable records.');
}));

/**
 * DELETE /api/payments/:id
 * Delete/cancel a payment (reverse the payment)
 */
paymentsRouter.delete("/:id", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Deleting payment: ${id}`);

  if (!id) {
    throw new ValidationError('Payment ID is required');
  }

  if (id.startsWith('customer_')) {
    const invoiceId = id.replace('customer_', '');
    
    if (!validateId(invoiceId)) {
      throw new ValidationError('Invalid payment ID format');
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) {
      throw new NotFoundError('Payment', id);
    }

    // Reverse the payment by updating invoice status
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: invoice.status === 'paid' ? 'sent' : invoice.status,
        paidAt: null,
      },
    });

    // Update job status if needed
    await prisma.job.update({
      where: { id: invoice.jobId },
      data: {
        status: invoice.status === 'paid' ? 'invoiced' : undefined,
      },
    });

    routeLogger.info('Customer payment deleted', { invoiceId });
    res.json({
      message: "Payment deleted successfully",
    });
  } else if (id.startsWith('supplier_')) {
    const supplierInvoiceId = id.replace('supplier_', '');
    
    if (!validateId(supplierInvoiceId)) {
      throw new ValidationError('Invalid payment ID format');
    }

    const supplierInvoice = await prisma.supplierInvoice.findUnique({
      where: { id: supplierInvoiceId },
    });

    if (!supplierInvoice) {
      throw new NotFoundError('Payment', id);
    }

    // Reverse the payment by updating supplier invoice status
    await prisma.supplierInvoice.update({
      where: { id: supplierInvoiceId },
      data: {
        status: supplierInvoice.status === 'paid' ? 'unpaid' : supplierInvoice.status,
      },
    });

    routeLogger.info('Supplier payment deleted', { supplierInvoiceId });
    res.json({
      message: "Payment deleted successfully",
    });
  } else {
    throw new ValidationError('Invalid payment ID format. Must start with "customer_" or "supplier_"');
  }
}));

/**
 * POST /api/payments/customer
 * Record a customer payment and match it to an invoice (backward compatibility)
 */
paymentsRouter.post("/customer", asyncHandler(async (req: Request, res: Response) => {
  const { invoiceId, amount, paymentMethod, notes, bankTransactionId } = req.body;
  
  routeLogger.debug('Recording customer payment', { invoiceId, amount });

  if (!invoiceId || !amount) {
    throw new ValidationError('invoiceId and amount are required');
  }

  // Validate ID format
  if (!validateId(invoiceId)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  // Validate amount
  const paymentAmount = parseFloat(amount);
  if (isNaN(paymentAmount) || paymentAmount <= 0) {
    throw new ValidationError('Amount must be a positive number');
  }

  // Verify invoice exists
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      job: true,
    },
  });

  if (!invoice) {
    throw new NotFoundError('Invoice', invoiceId);
  }

  if (invoice.status === "paid") {
    throw new ValidationError('Invoice is already paid');
  }

    // Match payment to invoice
    const matchResult = await matchPaymentToInvoice(invoiceId, parseFloat(amount));

    // If invoice is fully paid, schedule supplier payments for the job
    let scheduledPayments = null;
    if (matchResult.remainingBalance <= 0.01) {
      try {
        scheduledPayments = await scheduleSupplierPaymentsForJob(invoice.jobId);
      } catch (error: any) {
        console.error("Error scheduling supplier payments:", error);
        // Don't fail the payment if scheduling fails
      }
    }

    // Create bank transaction record if provided
    let bankTransaction = null;
    if (bankTransactionId) {
      bankTransaction = await prisma.bankTransaction.create({
        data: {
          externalId: bankTransactionId,
          accountId: "default", // TODO: Get from request or config
          amount: parseFloat(amount),
          type: "credit",
          postedAt: new Date(),
          description: `Payment for invoice ${invoice.invoiceNumber}`,
          matchedInvoiceId: invoiceId,
        },
      });
    }

    res.status(201).json({
      data: {
        matchResult,
        scheduledPayments,
        bankTransaction,
      },
      message: "Payment recorded and matched to invoice",
    });
}));

/**
 * GET /api/payments/supplier/scheduled
 * Get all scheduled supplier payments
 */
paymentsRouter.get("/supplier/scheduled", asyncHandler(async (req: Request, res: Response) => {
  const { limit, dueBefore } = req.query;
  
  routeLogger.debug('Fetching scheduled supplier payments', { limit, dueBefore });

  const where: any = {
    status: "scheduled",
  };

  if (dueBefore) {
    const dueDate = new Date(dueBefore as string);
    if (isNaN(dueDate.getTime())) {
      throw new ValidationError('Invalid dueBefore date format');
    }
    where.dueDate = {
      lte: dueDate,
    };
  }

  const scheduledPayments = await prisma.supplierInvoice.findMany({
    where,
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          contactEmail: true,
          contactPhone: true,
        },
      },
      po: {
        include: {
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
    orderBy: {
      dueDate: "asc",
    },
    take: limit ? parseInt(limit as string) : undefined,
  });

    // Calculate totals
    const totalAmount = scheduledPayments.reduce((sum: any, inv: any) => {
      return sum + parseFloat(inv.amount.toString());
    }, 0);

    res.json({
      data: {
        data: scheduledPayments,
        summary: {
          count: scheduledPayments.length,
          totalAmount,
        },
      },
      message: "Scheduled payments retrieved successfully",
    });
}));

/**
 * GET /api/payments/cash-flow
 * Get cash flow data and projections
 */
paymentsRouter.get("/cash-flow", async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const options: any = {};
    if (startDate) options.startDate = new Date(startDate as string);
    if (endDate) options.endDate = new Date(endDate as string);

    const cashFlow = await calculateCashFlow(options);

    res.json({
      data: cashFlow,
    });
  } catch (error: any) {
    console.error("Error calculating cash flow:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to calculate cash flow",
      },
    });
  }
});

/**
 * GET /api/payments/supplier/by-job/:jobId
 * Get all supplier invoices for a specific job
 */
paymentsRouter.get("/supplier/by-job/:jobId", asyncHandler(async (req: Request, res: Response) => {
  const { jobId } = req.params;
  
  routeLogger.debug(`Fetching supplier invoices for job: ${jobId}`);

  if (!validateId(jobId)) {
    throw new ValidationError('Invalid job ID format');
  }

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      purchaseOrders: {
        include: {
          supplierInvoices: {
            include: {
              supplier: true,
            },
          },
        },
      },
    },
  });

  if (!job) {
    throw new NotFoundError('Job', jobId);
  }

  // Flatten supplier invoices from all POs
  const supplierInvoices = job.purchaseOrders.flatMap((po: any) => po.supplierInvoices);

  routeLogger.info(`Fetched ${supplierInvoices.length} supplier invoices for job: ${jobId}`);
  res.json({
    data: supplierInvoices,
    summary: {
      count: supplierInvoices.length,
      totalAmount: supplierInvoices.reduce((sum: any, inv: any) => {
        return sum + parseFloat(inv.amount.toString());
      }, 0),
      unpaidAmount: supplierInvoices
        .filter((inv: any) => inv.status === 'unpaid' || inv.status === 'scheduled')
        .reduce((sum: any, inv: any) => {
          return sum + parseFloat(inv.amount.toString());
        }, 0),
    },
  });
}));

/**
 * POST /api/payments/supplier/:id/unschedule
 * Unschedule a supplier invoice (move back to unpaid)
 */
paymentsRouter.post("/supplier/:id/unschedule", async (req: Request, res: Response) => {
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

    if (supplierInvoice.status !== "scheduled") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Supplier invoice must be scheduled to unschedule. Current status: ${supplierInvoice.status}`,
        },
      });
    }

    const updated = await prisma.supplierInvoice.update({
      where: { id },
      data: {
        status: "unpaid",
      },
    });

    res.json({
      data: updated,
      message: "Supplier invoice unscheduled",
    });
  } catch (error: any) {
    console.error("Error unscheduling supplier invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to unschedule supplier invoice",
      },
    });
  }
});


