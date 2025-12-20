import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { requireAdmin } from "../middleware/authorization";
import { authenticateApiKey, AuthenticatedRequest } from "../middleware/auth";
import { generateQuoteWithAI, calculateQuote, generateQuoteNumber } from "../services/quoteService";
import { QuoteConfig } from "../services/quoteService";
import { generateQuoteDocument } from "../services/documentService";
import { validateId, sanitizeString, validateUrl } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";
import { parsePaginationParams, createPaginatedResponse } from "../utils/pagination";
import { parseSearchParams, buildSearchWhere, buildSortOrder } from "../utils/search";
import { exportToCSV, exportToJSON, exportToExcel } from "../utils/export";
import { handleQuoteApproved } from "../services/workflowService";

export const quotesRouter = Router();
const routeLogger = logger.withContext('QuotesRoute');

/**
 * GET /api/quotes
 * List all quotes with pagination, search, and filtering
 */
quotesRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Fetching quotes', { query: req.query });
  
  // Parse pagination
  const { skip, take, page, pageSize } = parsePaginationParams(req.query);
  
  // Parse search and filters
  const searchParams = parseSearchParams(req.query, ['quoteNumber', 'notes']);
  const where: any = buildSearchWhere(searchParams, ['quoteNumber', 'notes']);
  
  if (req.query.jobId) {
    if (!validateId(req.query.jobId as string)) {
      throw new ValidationError('Invalid job ID format');
    }
    where.jobId = req.query.jobId as string;
  }
  if (req.query.status) {
    where.status = sanitizeString(req.query.status as string, 50);
  }

  const orderBy = buildSortOrder(searchParams.sortBy, searchParams.sortOrder, 'createdAt');

  // Get total count for pagination
  const total = await prisma.quote.count({ where });

  // Fetch quotes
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
    orderBy,
    skip,
    take,
  });

  routeLogger.info(`Fetched ${quotes.length} quotes (page ${page})`);
  res.json(createPaginatedResponse(quotes, page, pageSize, total));
}));

/**
 * GET /api/quotes/:id
 * Get a single quote by ID
 */
quotesRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Fetching quote: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid quote ID format');
  }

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
    throw new NotFoundError('Quote', id);
  }

  routeLogger.info(`Fetched quote: ${id}`);
  res.json({ data: quote });
}));

/**
 * POST /api/jobs/:id/generate-quote
 * Generate a quote for a job
 */
quotesRouter.post("/jobs/:id/generate-quote", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  const {
    useAI,
    photoUrls,
    voiceTranscript,
    quoteConfig,
  } = req.body;
  
  routeLogger.debug(`Generating quote for job: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  // Verify job exists
  const job = await prisma.job.findUnique({
    where: { id },
  });

  if (!job) {
    throw new NotFoundError('Job', id);
  }

      // Validate photoUrls if provided
      if (photoUrls && Array.isArray(photoUrls)) {
        for (const url of photoUrls) {
          if (typeof url !== 'string' || !validateUrl(url)) {
            throw new ValidationError(`Invalid photo URL: ${url}`);
          }
        }
      }

  // Sanitize voiceTranscript if provided
  const sanitizedTranscript = voiceTranscript ? sanitizeString(voiceTranscript, 10000) : undefined;

  // Generate quote
  const result = await generateQuoteWithAI(id, {
    useAI: useAI === true,
    photoUrls: photoUrls || [],
    voiceTranscript: sanitizedTranscript,
    quoteConfig: quoteConfig || {},
  });

  routeLogger.info(`Generated quote: ${result.quote.id} for job: ${id}`);
  res.status(201).json({
    data: result.quote,
    interpretation: result.interpretation,
    message: "Quote generated successfully",
  });
}));

/**
 * POST /api/quotes/:id/approve
 * Approve a quote (moves it to approved status)
 * Requires admin role
 */
quotesRouter.post("/:id/approve", authenticateApiKey, requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Approving quote: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid quote ID format');
  }

  const quote = await prisma.quote.findUnique({
    where: { id },
  });

  if (!quote) {
    throw new NotFoundError('Quote', id);
  }

  if (quote.status !== "draft" && quote.status !== "pending_approval") {
    throw new ValidationError(`Quote cannot be approved from status: ${quote.status}`);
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

  routeLogger.info(`Approved quote: ${id}`);
  res.json({
    data: updated,
    message: "Quote approved successfully",
  });
}));

/**
 * POST /api/quotes/:id/send
 * Mark quote as sent (moves it to sent status)
 */
quotesRouter.post("/:id/send", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Sending quote: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid quote ID format');
  }

  const quote = await prisma.quote.findUnique({
    where: { id },
  });

  if (!quote) {
    throw new NotFoundError('Quote', id);
  }

  if (quote.status !== "approved") {
    throw new ValidationError(`Quote must be approved before sending. Current status: ${quote.status}`);
  }

  const updated = await prisma.quote.update({
    where: { id },
    data: {
      status: "sent",
      sentAt: new Date(),
    },
  });

  routeLogger.info(`Sent quote: ${id}`);
  res.json({
    data: updated,
    message: "Quote marked as sent",
  });
}));

/**
 * POST /api/quotes/:id/accept
 * Mark quote as accepted by customer
 */
quotesRouter.post("/:id/accept", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Accepting quote: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid quote ID format');
  }

  const quote = await prisma.quote.findUnique({
    where: { id },
  });

  if (!quote) {
    throw new NotFoundError('Quote', id);
  }

  if (quote.status !== "sent") {
    throw new ValidationError(`Quote must be sent before accepting. Current status: ${quote.status}`);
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

  routeLogger.info(`Accepted quote: ${id}`);
  res.json({
    data: updated,
    message: "Quote accepted and job scheduled",
  });
}));

/**
 * POST /api/quotes/:id/reject
 * Mark quote as rejected by customer
 */
quotesRouter.post("/:id/reject", authenticateApiKey, requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Rejecting quote: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid quote ID format');
  }

  const quote = await prisma.quote.findUnique({
    where: { id },
  });

  if (!quote) {
    throw new NotFoundError('Quote', id);
  }

  const updated = await prisma.quote.update({
    where: { id },
    data: {
      status: "rejected",
      rejectedAt: new Date(),
    },
  });

  routeLogger.info(`Rejected quote: ${id}`);
  res.json({
    data: updated,
    message: "Quote rejected",
  });
}));

/**
 * PUT /api/quotes/:id
 * Update a quote
 */
quotesRouter.put("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = (req as any).params;
  const updateData = req.body;
  
  routeLogger.debug(`Updating quote: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid quote ID format');
  }

  const quote = await prisma.quote.findUnique({
    where: { id },
  });

  if (!quote) {
    throw new NotFoundError('Quote', id);
  }

  // Only allow updates to draft quotes
  if (quote.status !== "draft") {
    throw new ValidationError(`Only draft quotes can be updated. Current status: ${quote.status}`);
  }

  const data: any = {};
  if (updateData.notes !== undefined) data.notes = updateData.notes ? sanitizeString(updateData.notes, 5000) : null;
  if (updateData.expiresAt !== undefined) data.expiresAt = updateData.expiresAt ? new Date(updateData.expiresAt) : null;
  if (updateData.status !== undefined) data.status = sanitizeString(updateData.status, 50);
  if (updateData.showLineItems !== undefined) data.showLineItems = Boolean(updateData.showLineItems);

  const updated = await prisma.quote.update({
    where: { id },
    data,
  });

  routeLogger.info(`Updated quote: ${id}`);
  res.json({ data: updated });
}));

/**
 * DELETE /api/quotes/:id
 * Delete a quote (only if draft)
 */
quotesRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = (req as any).params;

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
    const { id } = (req as any).params;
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

/**
 * POST /api/quotes/bulk-update
 * Bulk update multiple quotes
 */
quotesRouter.post("/bulk-update", asyncHandler(async (req: Request, res: Response) => {
  const { ids, data } = req.body;

  routeLogger.debug('Bulk updating quotes', { count: ids?.length });

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('ids must be a non-empty array');
  }

  if (!data || typeof data !== 'object') {
    throw new ValidationError('data must be an object');
  }

  // Validate all IDs
  for (const id of ids) {
    if (!validateId(id)) {
      throw new ValidationError(`Invalid quote ID: ${id}`);
    }
  }

  // Build update data
  const updateData: any = {};
  if (data.status !== undefined) {
    updateData.status = sanitizeString(data.status, 50);
  }
  if (data.notes !== undefined) {
    updateData.notes = data.notes ? sanitizeString(data.notes, 5000) : null;
  }

  // Perform bulk update
  const result = await prisma.quote.updateMany({
    where: {
      id: { in: ids },
    },
    data: updateData,
  });

  routeLogger.info(`Bulk updated ${result.count} quotes`);
  res.json({
    data: {
      updated: result.count,
      ids,
    },
  });
}));

/**
 * POST /api/quotes/bulk-delete
 * Bulk delete multiple quotes
 */
quotesRouter.post("/bulk-delete", asyncHandler(async (req: Request, res: Response) => {
  const { ids } = req.body;

  routeLogger.debug('Bulk deleting quotes', { count: ids?.length });

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('ids must be a non-empty array');
  }

  // Validate all IDs
  for (const id of ids) {
    if (!validateId(id)) {
      throw new ValidationError(`Invalid quote ID: ${id}`);
    }
  }

  // Perform bulk delete
  const result = await prisma.quote.deleteMany({
    where: {
      id: { in: ids },
    },
  });

  routeLogger.info(`Bulk deleted ${result.count} quotes`);
  res.json({
    data: {
      deleted: result.count,
      ids,
    },
  });
}));

/**
 * GET /api/quotes/export
 * Export quotes to CSV, JSON, or Excel
 */
quotesRouter.get("/export", asyncHandler(async (req: Request, res: Response) => {
  const { format = 'csv' } = req.query;
  const filename = `quotes-${new Date().toISOString().split('T')[0]}`;

  routeLogger.debug('Exporting quotes', { format });

  // Parse search and filters
  const searchParams = parseSearchParams(req.query, ['quoteNumber', 'notes']);
  const where: any = buildSearchWhere(searchParams, ['quoteNumber', 'notes']);
  
  if (req.query.jobId) {
    if (validateId(req.query.jobId as string)) {
      where.jobId = req.query.jobId as string;
    }
  }
  if (req.query.status) {
    where.status = sanitizeString(req.query.status as string, 50);
  }

  const orderBy = buildSortOrder(searchParams.sortBy, searchParams.sortOrder, 'createdAt');

  // Fetch all matching quotes
  const quotes = await prisma.quote.findMany({
    where,
    include: {
      job: {
        select: {
          jobNumber: true,
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy,
  });

  // Flatten data for export
  const exportData = quotes.map((quote: any) => ({
    id: quote.id,
    quoteNumber: quote.quoteNumber || '',
    jobNumber: quote.job?.jobNumber || '',
    customerName: quote.job?.customer?.name || '',
    status: quote.status,
    subtotal: quote.subtotal.toString(),
    tax: quote.tax.toString(),
    total: quote.total.toString(),
    createdAt: quote.createdAt.toISOString(),
    updatedAt: quote.updatedAt.toISOString(),
  }));

  // Export based on format
  switch (format) {
    case 'csv':
      exportToCSV(res, exportData, filename, Object.keys(exportData[0] || {}));
      break;
    case 'json':
      exportToJSON(res, exportData, filename);
      break;
    case 'excel':
    case 'xlsx':
      await exportToExcel(res, exportData, filename, Object.keys(exportData[0] || {}));
      break;
    default:
      throw new ValidationError(`Unsupported export format: ${format}. Supported: csv, json, excel`);
  }

  routeLogger.info(`Exported ${exportData.length} quotes as ${format}`);
}));

