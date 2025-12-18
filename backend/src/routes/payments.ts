import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { matchPaymentToInvoice, scheduleSupplierPaymentsForJob, calculateCashFlow } from "../services/paymentService";

export const paymentsRouter = Router();

/**
 * POST /api/payments/customer
 * Record a customer payment and match it to an invoice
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
  } catch (error: any) {
    console.error("Error recording customer payment:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to record customer payment",
      },
    });
  }
});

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
    const totalAmount = scheduledPayments.reduce((sum, inv) => {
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
  } catch (error: any) {
    console.error("Error fetching scheduled supplier payments:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch scheduled supplier payments",
      },
    });
  }
});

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
  const supplierInvoices = job.purchaseOrders.flatMap(po => po.supplierInvoices);

  routeLogger.info(`Fetched ${supplierInvoices.length} supplier invoices for job: ${jobId}`);
  res.json({
    data: supplierInvoices,
    summary: {
      count: supplierInvoices.length,
      totalAmount: supplierInvoices.reduce((sum, inv) => {
        return sum + parseFloat(inv.amount.toString());
      }, 0),
      unpaidAmount: supplierInvoices
        .filter(inv => inv.status === 'unpaid' || inv.status === 'scheduled')
        .reduce((sum, inv) => {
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


