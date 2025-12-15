import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { requireAdmin } from "../middleware/authorization";
import { AuthenticatedRequest } from "../middleware/auth";
import { generateInvoice, calculateInvoice, generateInvoiceNumber } from "../services/invoiceService";
import { generateInvoiceDocument } from "../services/documentService";

export const invoicesRouter = Router();

/**
 * GET /api/invoices
 * List all invoices with optional filtering
 */
invoicesRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { jobId, status, limit } = req.query;

    const where: any = {};
    if (jobId) where.jobId = jobId as string;
    if (status) where.status = status as string;

    const invoices = await prisma.invoice.findMany({
      where,
      select: {
        id: true,
        invoiceNumber: true,
        jobId: true,
        billingProfileId: true,
        status: true,
        subtotal: true,
        tax: true,
        total: true,
        lineItemsJson: true,
        showLineItems: true,
        dueDate: true,
        issuedAt: true,
        paidAt: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        job: {
          select: {
            id: true,
            jobNumber: true,
            customer: {
              select: {
                id: true,
                name: true,
                phone: true,
              },
            },
          },
        },
        billingProfile: {
          select: {
            id: true,
            billingName: true,
            billingEmail: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit ? parseInt(limit as string) : undefined,
    });

    res.json({ data: invoices });
  } catch (error: any) {
    console.error("Error fetching invoices:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch invoices",
      },
    });
  }
});

/**
 * GET /api/invoices/:id
 * Get a single invoice by ID
 */
invoicesRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      select: {
        id: true,
        invoiceNumber: true,
        jobId: true,
        billingProfileId: true,
        status: true,
        subtotal: true,
        tax: true,
        total: true,
        lineItemsJson: true,
        showLineItems: true,
        dueDate: true,
        issuedAt: true,
        paidAt: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        job: {
          select: {
            id: true,
            jobNumber: true,
            customerId: true,
            status: true,
            contactName: true,
            contactPhone: true,
            contactEmail: true,
            jobSiteAddressLine1: true,
            jobSiteAddressLine2: true,
            city: true,
            state: true,
            postalCode: true,
            notes: true,
            customer: {
              select: {
                id: true,
                name: true,
                phone: true,
                primaryEmail: true,
              },
            },
            materials: {
              select: {
                id: true,
                partId: true,
                quantity: true,
                unit: true,
                unitPrice: true,
                unitCost: true,
                source: true,
                notes: true,
                part: {
                  select: {
                    id: true,
                    name: true,
                    partNumber: true,
                    defaultUnit: true,
                  },
                },
              },
            },
          },
        },
        billingProfile: {
          select: {
            id: true,
            billingName: true,
            billingEmail: true,
            billingAddressLine1: true,
            billingAddressLine2: true,
          },
        },
      },
    });

    if (!invoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Invoice not found",
        },
      });
    }

    res.json({ data: invoice });
  } catch (error: any) {
    console.error("Error fetching invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch invoice",
      },
    });
  }
});

/**
 * POST /api/jobs/:id/generate-invoice
 * Generate an invoice for a completed job
 */
invoicesRouter.post("/jobs/:id/generate-invoice", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      invoiceConfig,
      dueDateDays,
      notes,
      useQuote,
      quoteId,
    } = req.body;

    // Verify job exists
    const job = await prisma.job.findUnique({
      where: { id },
    });

    if (!job) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Job not found",
        },
      });
    }

    // If generating from quote, verify quote exists and is accepted
    if (useQuote && quoteId) {
      const quote = await prisma.quote.findUnique({
        where: { id: quoteId },
      });

      if (!quote) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Quote not found",
          },
        });
      }

      if (quote.status !== 'accepted') {
        return res.status(400).json({
          error: {
            code: "INVALID_STATUS",
            message: `Quote must be accepted before generating invoice. Current status: ${quote.status}`,
          },
        });
      }

      if (quote.jobId !== id) {
        return res.status(400).json({
          error: {
            code: "INVALID_QUOTE",
            message: "Quote does not belong to this job",
          },
        });
      }
    }

    // Generate invoice
    const invoice = await generateInvoice(id, {
      invoiceConfig: invoiceConfig || {},
      dueDateDays: dueDateDays || 30,
      notes: notes || undefined,
      quoteId: useQuote && quoteId ? quoteId : undefined,
    });

    res.status(201).json({
      data: invoice,
      message: "Invoice generated successfully",
    });
  } catch (error: any) {
    console.error("Error generating invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to generate invoice",
      },
    });
  }
});

/**
 * POST /api/invoices/:id/approve
 * Approve an invoice (moves it to sent status)
 * Requires admin role
 */
invoicesRouter.post("/:id/approve", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const invoice = await prisma.invoice.findUnique({
      where: { id },
    });

    if (!invoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Invoice not found",
        },
      });
    }

    if (invoice.status !== "draft") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Invoice cannot be approved from status: ${invoice.status}`,
        },
      });
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: "sent",
        issuedAt: new Date(),
      },
      include: {
        job: {
          select: {
            id: true,
            jobNumber: true,
          },
        },
      },
    });

    // Update job status to invoiced
    await prisma.job.update({
      where: { id: invoice.jobId },
      data: {
        status: "invoiced",
      },
    });

    res.json({
      data: updated,
      message: "Invoice approved and sent",
    });
  } catch (error: any) {
    console.error("Error approving invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to approve invoice",
      },
    });
  }
});

/**
 * POST /api/invoices/:id/mark-paid
 * Mark invoice as paid
 */
invoicesRouter.post("/:id/mark-paid", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const invoice = await prisma.invoice.findUnique({
      where: { id },
    });

    if (!invoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Invoice not found",
        },
      });
    }

    if (invoice.status !== "sent") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Invoice must be sent before marking as paid. Current status: ${invoice.status}`,
        },
      });
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: "paid",
        paidAt: new Date(),
      },
    });

    // Update job status to paid
    await prisma.job.update({
      where: { id: invoice.jobId },
      data: {
        status: "paid",
      },
    });

    res.json({
      data: updated,
      message: "Invoice marked as paid",
    });
  } catch (error: any) {
    console.error("Error marking invoice as paid:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to mark invoice as paid",
      },
    });
  }
});

/**
 * POST /api/invoices/:id/void
 * Void an invoice
 */
invoicesRouter.post("/:id/void", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const invoice = await prisma.invoice.findUnique({
      where: { id },
    });

    if (!invoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Invoice not found",
        },
      });
    }

    if (invoice.status === "paid") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: "Cannot void a paid invoice",
        },
      });
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: "void",
      },
    });

    res.json({
      data: updated,
      message: "Invoice voided",
    });
  } catch (error: any) {
    console.error("Error voiding invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to void invoice",
      },
    });
  }
});

/**
 * PUT /api/invoices/:id
 * Update an invoice
 */
invoicesRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const invoice = await prisma.invoice.findUnique({
      where: { id },
    });

    if (!invoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Invoice not found",
        },
      });
    }

    // Only allow updates to draft invoices
    if (invoice.status !== "draft") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Only draft invoices can be updated. Current status: ${invoice.status}`,
        },
      });
    }

    const data: any = {};
    if (updateData.dueDate !== undefined) data.dueDate = updateData.dueDate ? new Date(updateData.dueDate) : null;
    if (updateData.notes !== undefined) data.notes = updateData.notes;
    if (updateData.paymentLinksJson !== undefined) data.paymentLinksJson = updateData.paymentLinksJson;
    if (updateData.showLineItems !== undefined) data.showLineItems = Boolean(updateData.showLineItems);

    const updated = await prisma.invoice.update({
      where: { id },
      data,
    });

    res.json({ data: updated });
  } catch (error: any) {
    console.error("Error updating invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update invoice",
      },
    });
  }
});

/**
 * DELETE /api/invoices/:id
 * Delete an invoice (only if draft)
 */
invoicesRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const invoice = await prisma.invoice.findUnique({
      where: { id },
    });

    if (!invoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Invoice not found",
        },
      });
    }

    // Only allow deletion of draft invoices
    if (invoice.status !== "draft") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Only draft invoices can be deleted. Current status: ${invoice.status}`,
        },
      });
    }

    await prisma.invoice.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting invoice:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete invoice",
      },
    });
  }
});

/**
 * GET /api/invoices/:id/document
 * Generate invoice document (PDF or HTML)
 */
invoicesRouter.get("/:id/document", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const format = (req.query.format as string) || "pdf"; // 'pdf' or 'html'

    if (format !== "pdf" && format !== "html") {
      return res.status(400).json({
        error: {
          code: "INVALID_FORMAT",
          message: "Format must be 'pdf' or 'html'",
        },
      });
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        job: {
          include: {
            customer: true,
          },
        },
        billingProfile: true,
      },
    });

    if (!invoice) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Invoice not found",
        },
      });
    }

    const companyInfo = req.query.companyName
      ? {
          name: req.query.companyName as string,
          address: req.query.companyAddress as string | undefined,
          phone: req.query.companyPhone as string | undefined,
          email: req.query.companyEmail as string | undefined,
        }
      : undefined;

    // Use the document service to generate invoice document
    const document = await generateInvoiceDoc(
      invoice.id,
      format as "pdf" | "html",
      companyInfo
    );

    res.setHeader("Content-Type", document.contentType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${document.filename}"`
    );

    res.send(document.content);
  } catch (error: any) {
    console.error("Error generating invoice document:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to generate invoice document",
      },
    });
  }
});

// Import document service functions
import { generateInvoiceDocument as generateInvoiceDoc } from "../services/documentService";

