import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { requireAdmin } from "../middleware/authorization";
import { authenticateApiKey, AuthenticatedRequest } from "../middleware/auth";
import { generateQuoteWithAI, calculateQuote, generateQuoteNumber } from "../services/quoteService";
import { QuoteConfig } from "../services/quoteService";
import { generateQuoteDocument } from "../services/documentService";

export const quotesRouter = Router();

/**
 * GET /api/quotes
 * List all quotes with optional filtering
 */
quotesRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { jobId, status, limit } = req.query;

    const where: any = {};
    if (jobId) where.jobId = jobId as string;
    if (status) where.status = status as string;

    const quotes = await prisma.quote.findMany({
      where,
      select: {
        id: true,
        quoteNumber: true,
        jobId: true,
        billingProfileId: true,
        status: true,
        version: true,
        subtotal: true,
        tax: true,
        total: true,
        lineItemsJson: true,
        showLineItems: true,
        laborHours: true,
        laborRate: true,
        laborTotal: true,
        materialMarkup: true,
        serviceFee: true,
        minimumCharge: true,
        expiresAt: true,
        sentAt: true,
        approvedAt: true,
        acceptedAt: true,
        rejectedAt: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        job: {
          select: {
            id: true,
            jobNumber: true,
            customerId: true,
            customer: {
              select: {
                id: true,
                name: true,
                phone: true,
                primaryEmail: true,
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

    res.json({ data: quotes });
  } catch (error: any) {
    console.error("Error fetching quotes:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch quotes",
      },
    });
  }
});

/**
 * GET /api/quotes/:id
 * Get a single quote by ID
 */
quotesRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const quote = await prisma.quote.findUnique({
      where: { id },
      include: {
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
                unitCost: true,
                unitPrice: true,
                source: true,
                notes: true,
                part: {
                  select: {
                    id: true,
                    name: true,
                    description: true,
                    partNumber: true,
                    category: true,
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

    if (!quote) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Quote not found",
        },
      });
    }

    res.json({ data: quote });
  } catch (error: any) {
    console.error("Error fetching quote:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch quote",
      },
    });
  }
});

/**
 * POST /api/jobs/:id/generate-quote
 * Generate a quote for a job
 */
quotesRouter.post("/jobs/:id/generate-quote", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      useAI,
      photoUrls,
      voiceTranscript,
      quoteConfig,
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

    // Generate quote
    const result = await generateQuoteWithAI(id, {
      useAI: useAI === true,
      photoUrls: photoUrls || [],
      voiceTranscript: voiceTranscript || undefined,
      quoteConfig: quoteConfig || {},
    });

    res.status(201).json({
      data: result.quote,
      interpretation: result.interpretation,
      message: "Quote generated successfully",
    });
  } catch (error: any) {
    console.error("Error generating quote:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to generate quote",
      },
    });
  }
});

/**
 * POST /api/quotes/:id/approve
 * Approve a quote (moves it to approved status)
 * Requires admin role
 */
quotesRouter.post("/:id/approve", authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const quote = await prisma.quote.findUnique({
      where: { id },
    });

    if (!quote) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Quote not found",
        },
      });
    }

    if (quote.status !== "draft" && quote.status !== "pending_approval") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Quote cannot be approved from status: ${quote.status}`,
        },
      });
    }

    const updated = await prisma.quote.update({
      where: { id },
      data: {
        status: "approved",
        approvedAt: new Date(),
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

    res.json({
      data: updated,
      message: "Quote approved successfully",
    });
  } catch (error: any) {
    console.error("Error approving quote:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to approve quote",
      },
    });
  }
});

/**
 * POST /api/quotes/:id/send
 * Mark quote as sent (moves it to sent status)
 */
quotesRouter.post("/:id/send", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const quote = await prisma.quote.findUnique({
      where: { id },
    });

    if (!quote) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Quote not found",
        },
      });
    }

    if (quote.status !== "approved") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Quote must be approved before sending. Current status: ${quote.status}`,
        },
      });
    }

    const updated = await prisma.quote.update({
      where: { id },
      data: {
        status: "sent",
        sentAt: new Date(),
      },
    });

    res.json({
      data: updated,
      message: "Quote marked as sent",
    });
  } catch (error: any) {
    console.error("Error sending quote:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to send quote",
      },
    });
  }
});

/**
 * POST /api/quotes/:id/accept
 * Mark quote as accepted by customer
 */
quotesRouter.post("/:id/accept", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const quote = await prisma.quote.findUnique({
      where: { id },
    });

    if (!quote) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Quote not found",
        },
      });
    }

    if (quote.status !== "sent") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Quote must be sent before accepting. Current status: ${quote.status}`,
        },
      });
    }

    const updated = await prisma.quote.update({
      where: { id },
      data: {
        status: "accepted",
        acceptedAt: new Date(),
      },
    });

    // Update job status to scheduled or working
    await prisma.job.update({
      where: { id: quote.jobId },
      data: {
        status: "scheduled",
      },
    });

    res.json({
      data: updated,
      message: "Quote accepted and job scheduled",
    });
  } catch (error: any) {
    console.error("Error accepting quote:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to accept quote",
      },
    });
  }
});

/**
 * POST /api/quotes/:id/reject
 * Mark quote as rejected by customer
 */
quotesRouter.post("/:id/reject", authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const quote = await prisma.quote.findUnique({
      where: { id },
    });

    if (!quote) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Quote not found",
        },
      });
    }

    const updated = await prisma.quote.update({
      where: { id },
      data: {
        status: "rejected",
        rejectedAt: new Date(),
      },
    });

    res.json({
      data: updated,
      message: "Quote rejected",
    });
  } catch (error: any) {
    console.error("Error rejecting quote:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to reject quote",
      },
    });
  }
});

/**
 * PUT /api/quotes/:id
 * Update a quote
 */
quotesRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const quote = await prisma.quote.findUnique({
      where: { id },
    });

    if (!quote) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Quote not found",
        },
      });
    }

    // Only allow updates to draft quotes
    if (quote.status !== "draft") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Only draft quotes can be updated. Current status: ${quote.status}`,
        },
      });
    }

    const data: any = {};
    if (updateData.notes !== undefined) data.notes = updateData.notes;
    if (updateData.expiresAt !== undefined) data.expiresAt = updateData.expiresAt ? new Date(updateData.expiresAt) : null;
    if (updateData.status !== undefined) data.status = updateData.status;
    if (updateData.showLineItems !== undefined) data.showLineItems = Boolean(updateData.showLineItems);

    const updated = await prisma.quote.update({
      where: { id },
      data,
    });

    res.json({ data: updated });
  } catch (error: any) {
    console.error("Error updating quote:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update quote",
      },
    });
  }
});

/**
 * DELETE /api/quotes/:id
 * Delete a quote (only if draft)
 */
quotesRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const quote = await prisma.quote.findUnique({
      where: { id },
    });

    if (!quote) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Quote not found",
        },
      });
    }

    // Only allow deletion of draft quotes
    if (quote.status !== "draft") {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: `Only draft quotes can be deleted. Current status: ${quote.status}`,
        },
      });
    }

    await prisma.quote.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting quote:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete quote",
      },
    });
  }
});

/**
 * GET /api/quotes/:id/document
 * Generate quote document (PDF or HTML)
 */
quotesRouter.get("/:id/document", async (req: Request, res: Response) => {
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

    const companyInfo = req.query.companyName
      ? {
          name: req.query.companyName as string,
          address: req.query.companyAddress as string | undefined,
          phone: req.query.companyPhone as string | undefined,
          email: req.query.companyEmail as string | undefined,
        }
      : undefined;

    const document = await generateQuoteDocument(
      id,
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
    console.error("Error generating quote document:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to generate quote document",
      },
    });
  }
});

