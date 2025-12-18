import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { requireAdmin } from "../middleware/authorization";
import { authenticateApiKey, AuthenticatedRequest } from "../middleware/auth";
import { generateInvoice, calculateInvoice, generateInvoiceNumber } from "../services/invoiceService";
import { generateInvoiceDocument } from "../services/documentService";
import { validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";
import { parsePaginationParams, createPaginatedResponse } from "../utils/pagination";
import { parseSearchParams, buildSearchWhere, buildSortOrder } from "../utils/search";
import { exportToCSV, exportToJSON, exportToExcel } from "../utils/export";

export const invoicesRouter = Router();
const routeLogger = logger.withContext('InvoicesRoute');

/**
 * GET /api/invoices
 * List all invoices with pagination, search, and filtering
 */
invoicesRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Fetching invoices', { query: req.query });
  
  // Parse pagination
  const { skip, take, page, pageSize } = parsePaginationParams(req.query);
  
  // Parse search and filters
  const searchParams = parseSearchParams(req.query, ['invoiceNumber']);
  const where: any = buildSearchWhere(searchParams, ['invoiceNumber']);
  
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
  const total = await prisma.invoice.count({ where });

  // Fetch invoices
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
    orderBy,
    skip,
    take,
  });

  routeLogger.info(`Fetched ${invoices.length} invoices (page ${page})`);
  res.json(createPaginatedResponse(invoices, page, pageSize, total));
}));

/**
 * GET /api/invoices/:id
 * Get a single invoice by ID
 */
invoicesRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching invoice: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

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
    throw new NotFoundError('Invoice', id);
  }

  routeLogger.info(`Fetched invoice: ${id}`);
  res.json({ data: invoice });
}));

/**
 * POST /api/jobs/:id/generate-invoice
 * Generate an invoice for a completed job
 */
invoicesRouter.post("/jobs/:id/generate-invoice", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    invoiceConfig,
    dueDateDays,
    notes,
    useQuote,
    quoteId,
  } = req.body;
  
  routeLogger.debug(`Generating invoice for job: ${id}`);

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

  // If generating from quote, verify quote exists and is accepted
  if (useQuote && quoteId) {
    if (!validateId(quoteId)) {
      throw new ValidationError('Invalid quote ID format');
    }
    
    const quote = await prisma.quote.findUnique({
      where: { id: quoteId },
    });

    if (!quote) {
      throw new NotFoundError('Quote', quoteId);
    }

    if (quote.status !== 'accepted') {
      throw new ValidationError(`Quote must be accepted before generating invoice. Current status: ${quote.status}`);
    }

    if (quote.jobId !== id) {
      throw new ValidationError('Quote does not belong to this job');
    }
  }

  // Sanitize notes if provided
  const sanitizedNotes = notes ? sanitizeString(notes, 5000) : undefined;

  // Generate invoice
  const invoice = await generateInvoice(id, {
    invoiceConfig: invoiceConfig || {},
    dueDateDays: dueDateDays || 30,
    notes: sanitizedNotes,
    quoteId: useQuote && quoteId ? quoteId : undefined,
  });

  routeLogger.info(`Generated invoice: ${invoice.id} for job: ${id}`);
  res.status(201).json({
    data: invoice,
    message: "Invoice generated successfully",
  });
}));

/**
 * POST /api/invoices/:id/approve
 * Approve an invoice (moves it to sent status)
 * Requires admin role
 */
invoicesRouter.post("/:id/approve", authenticateApiKey, requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Approving invoice: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id },
  });

  if (!invoice) {
    throw new NotFoundError('Invoice', id);
  }

  if (invoice.status !== "draft") {
    throw new ValidationError(`Invoice cannot be approved from status: ${invoice.status}`);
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

  routeLogger.info(`Approved invoice: ${id}`);
  res.json({
    data: updated,
    message: "Invoice approved and sent",
  });
}));

/**
 * POST /api/invoices/:id/mark-paid
 * Mark invoice as paid
 */
invoicesRouter.post("/:id/mark-paid", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Marking invoice as paid: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id },
  });

  if (!invoice) {
    throw new NotFoundError('Invoice', id);
  }

  if (invoice.status !== "sent") {
    throw new ValidationError(`Invoice must be sent before marking as paid. Current status: ${invoice.status}`);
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

  routeLogger.info(`Marked invoice as paid: ${id}`);
  res.json({
    data: updated,
    message: "Invoice marked as paid",
  });
}));

/**
 * POST /api/invoices/:id/void
 * Void an invoice
 */
invoicesRouter.post("/:id/void", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Voiding invoice: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id },
  });

  if (!invoice) {
    throw new NotFoundError('Invoice', id);
  }

  if (invoice.status === "paid") {
    throw new ValidationError('Cannot void a paid invoice');
  }

  const updated = await prisma.invoice.update({
    where: { id },
    data: {
      status: "void",
    },
  });

  routeLogger.info(`Voided invoice: ${id}`);
  res.json({
    data: updated,
    message: "Invoice voided",
  });
}));

/**
 * PUT /api/invoices/:id
 * Update an invoice
 */
invoicesRouter.put("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const updateData = req.body;
  
  routeLogger.debug(`Updating invoice: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id },
  });

  if (!invoice) {
    throw new NotFoundError('Invoice', id);
  }

  // Only allow updates to draft invoices
  if (invoice.status !== "draft") {
    throw new ValidationError(`Only draft invoices can be updated. Current status: ${invoice.status}`);
  }

  const data: any = {};
  if (updateData.dueDate !== undefined) data.dueDate = updateData.dueDate ? new Date(updateData.dueDate) : null;
  if (updateData.notes !== undefined) data.notes = updateData.notes ? sanitizeString(updateData.notes, 5000) : null;
  if (updateData.paymentLinksJson !== undefined) data.paymentLinksJson = updateData.paymentLinksJson;
  if (updateData.showLineItems !== undefined) data.showLineItems = Boolean(updateData.showLineItems);

  const updated = await prisma.invoice.update({
    where: { id },
    data,
  });

  routeLogger.info(`Updated invoice: ${id}`);
  res.json({ data: updated });
}));

/**
 * DELETE /api/invoices/:id
 * Delete an invoice (only if draft)
 */
invoicesRouter.delete("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Deleting invoice: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id },
  });

  if (!invoice) {
    throw new NotFoundError('Invoice', id);
  }

  // Only allow deletion of draft invoices
  if (invoice.status !== "draft") {
    throw new ValidationError(`Only draft invoices can be deleted. Current status: ${invoice.status}`);
  }

  await prisma.invoice.delete({
    where: { id },
  });

  routeLogger.info(`Deleted invoice: ${id}`);
  res.status(204).send();
}));

/**
 * GET /api/invoices/:id/document
 * Generate invoice document (PDF or HTML)
 */
invoicesRouter.get("/:id/document", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const format = (req.query.format as string) || "pdf"; // 'pdf' or 'html'
  
  routeLogger.debug(`Generating invoice document: ${id}`, { format });

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  if (format !== "pdf" && format !== "html") {
    throw new ValidationError("Format must be 'pdf' or 'html'");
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

  const invoice = await prisma.invoice.findUnique({
    where: { id },
  });

  if (!invoice) {
    throw new NotFoundError('Invoice', id);
  }

  const companyInfo = req.query.companyName
    ? {
        name: sanitizeString(req.query.companyName as string, 255),
        address: req.query.companyAddress ? sanitizeString(req.query.companyAddress as string, 500) : undefined,
        phone: req.query.companyPhone ? sanitizeString(req.query.companyPhone as string, 50) : undefined,
        email: req.query.companyEmail ? sanitizeString(req.query.companyEmail as string, 255) : undefined,
      }
    : undefined;

  // Use the document service to generate invoice document
  const document = await generateInvoiceDocument(
    invoice.id,
    format as "pdf" | "html",
    companyInfo
  );

  routeLogger.info(`Generated invoice document: ${id} (${format})`);
  res.setHeader("Content-Type", document.contentType);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${document.filename}"`
  );

  res.send(document.content);
}));

/**
 * POST /api/invoices/bulk-update
 * Bulk update multiple invoices
 */
invoicesRouter.post("/bulk-update", asyncHandler(async (req: Request, res: Response) => {
  const { ids, data } = req.body;

  routeLogger.debug('Bulk updating invoices', { count: ids?.length });

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('ids must be a non-empty array');
  }

  if (!data || typeof data !== 'object') {
    throw new ValidationError('data must be an object');
  }

  // Validate all IDs
  for (const id of ids) {
    if (!validateId(id)) {
      throw new ValidationError(`Invalid invoice ID: ${id}`);
    }
  }

  // Build update data
  const updateData: any = {};
  if (data.status !== undefined) {
    updateData.status = sanitizeString(data.status, 50);
  }

  // Perform bulk update
  const result = await prisma.invoice.updateMany({
    where: {
      id: { in: ids },
    },
    data: updateData,
  });

  routeLogger.info(`Bulk updated ${result.count} invoices`);
  res.json({
    data: {
      updated: result.count,
      ids,
    },
  });
}));

/**
 * POST /api/invoices/bulk-delete
 * Bulk delete multiple invoices
 */
invoicesRouter.post("/bulk-delete", asyncHandler(async (req: Request, res: Response) => {
  const { ids } = req.body;

  routeLogger.debug('Bulk deleting invoices', { count: ids?.length });

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('ids must be a non-empty array');
  }

  // Validate all IDs
  for (const id of ids) {
    if (!validateId(id)) {
      throw new ValidationError(`Invalid invoice ID: ${id}`);
    }
  }

  // Perform bulk delete
  const result = await prisma.invoice.deleteMany({
    where: {
      id: { in: ids },
    },
  });

  routeLogger.info(`Bulk deleted ${result.count} invoices`);
  res.json({
    data: {
      deleted: result.count,
      ids,
    },
  });
}));

/**
 * GET /api/invoices/export
 * Export invoices to CSV, JSON, or Excel
 */
invoicesRouter.get("/export", asyncHandler(async (req: Request, res: Response) => {
  const { format = 'csv' } = req.query;
  const filename = `invoices-${new Date().toISOString().split('T')[0]}`;

  routeLogger.debug('Exporting invoices', { format });

  // Parse search and filters
  const searchParams = parseSearchParams(req.query, ['invoiceNumber']);
  const where: any = buildSearchWhere(searchParams, ['invoiceNumber']);
  
  if (req.query.jobId) {
    if (validateId(req.query.jobId as string)) {
      where.jobId = req.query.jobId as string;
    }
  }
  if (req.query.status) {
    where.status = sanitizeString(req.query.status as string, 50);
  }

  const orderBy = buildSortOrder(searchParams.sortBy, searchParams.sortOrder, 'createdAt');

  // Fetch all matching invoices
  const invoices = await prisma.invoice.findMany({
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
  const exportData = invoices.map(invoice => ({
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber || '',
    jobNumber: invoice.job?.jobNumber || '',
    customerName: invoice.job?.customer?.name || '',
    status: invoice.status,
    subtotal: invoice.subtotal.toString(),
    tax: invoice.tax.toString(),
    total: invoice.total.toString(),
    dueDate: invoice.dueDate?.toISOString() || '',
    issuedAt: invoice.issuedAt?.toISOString() || '',
    paidAt: invoice.paidAt?.toISOString() || '',
    createdAt: invoice.createdAt.toISOString(),
    updatedAt: invoice.updatedAt.toISOString(),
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
      exportToExcel(res, exportData, filename, Object.keys(exportData[0] || {}));
      break;
    default:
      throw new ValidationError(`Unsupported export format: ${format}. Supported: csv, json, excel`);
  }

  routeLogger.info(`Exported ${exportData.length} invoices as ${format}`);
}));


