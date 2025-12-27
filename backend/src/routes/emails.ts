import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { requireAdmin } from "../middleware/authorization";
import { authenticateApiKey, AuthenticatedRequest } from "../middleware/auth";
import {
  initializeEmailService,
  isEmailServiceConfigured,
  createEmailDraft,
  approveEmail,
  sendEmail,
} from "../services/emailService";
import {
  generateQuoteEmail,
  generateInvoiceEmail,
  generateGeneralEmail,
} from "../services/emailTemplateService";
import {
  draftEmailWithAI,
  improveEmailWithAI,
} from "../services/emailAIService";
import {
  trackEmailOpen,
  trackEmailClick,
  trackEmailBounce,
  getEmailTracking,
  processInboundEmail,
  extractEmailAttachments,
} from "../services/emailTrackingService";
import { validateId, sanitizeString, validateEmail } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";

export const emailsRouter = Router();
const routeLogger = logger.withContext('EmailsRoute');

// Most routes require authentication (tracking endpoints are public)
// Apply authentication middleware conditionally
emailsRouter.use((req: any, res: any, next: any) => {
  // Skip auth for tracking and inbound endpoints
  if (req.path.includes('/track/') || req.path === '/inbound') {
    return next();
  }
  authenticateApiKey(req, res, next);
});

/**
 * POST /api/emails/configure
 * Configure email service
 */
emailsRouter.post("/configure", asyncHandler(async (req: Request, res: Response) => {
  const { provider, config } = req.body;
  
  routeLogger.debug('Configuring email service', { provider });

  if (!provider || !config) {
    throw new ValidationError('provider and config are required');
  }

  const sanitizedProvider = sanitizeString(provider, 50);
  if (!['sendgrid', 'ses', 'smtp'].includes(sanitizedProvider)) {
    throw new ValidationError('provider must be \'sendgrid\', \'ses\', or \'smtp\'');
  }

  initializeEmailService(sanitizedProvider as 'sendgrid' | 'ses' | 'smtp', config);

  routeLogger.info('Email service configured successfully');
  res.json({
    message: "Email service configured successfully",
    configured: true,
  });
}));

/**
 * GET /api/emails/status
 * Check email service status
 */
emailsRouter.get("/status", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Checking email service status');
  
  const configured = isEmailServiceConfigured();
  
  routeLogger.info('Email service status checked', { configured });
  res.json({
    data: {
      configured,
    },
  });
}));

/**
 * POST /api/emails/draft
 * Create an email draft
 */
emailsRouter.post("/draft", asyncHandler(async (req: Request, res: Response) => {
  const {
    to,
    toName,
    from,
    fromName,
    subject,
    bodyHtml,
    bodyText,
    templateType,
    templateDataJson,
    requiresApproval,
    relatedQuoteId,
    relatedInvoiceId,
    relatedJobId,
  } = req.body;
  
  routeLogger.debug('Creating email draft', { to, from, subject });

  if (!to || !from || !subject) {
    throw new ValidationError('to, from, and subject are required');
  }

  // Validate email addresses
  if (!validateEmail(to)) {
    throw new ValidationError('Invalid to email address');
  }
  if (!validateEmail(from)) {
    throw new ValidationError('Invalid from email address');
  }

  // Validate related IDs if provided
  if (relatedQuoteId && !validateId(relatedQuoteId)) {
    throw new ValidationError('Invalid relatedQuoteId format');
  }
  if (relatedInvoiceId && !validateId(relatedInvoiceId)) {
    throw new ValidationError('Invalid relatedInvoiceId format');
  }
  if (relatedJobId && !validateId(relatedJobId)) {
    throw new ValidationError('Invalid relatedJobId format');
  }

  // Sanitize inputs
  const sanitizedTo = sanitizeString(to, 255);
  const sanitizedFrom = sanitizeString(from, 255);
  const sanitizedSubject = sanitizeString(subject, 500);
  const sanitizedToName = toName ? sanitizeString(toName, 255) : undefined;
  const sanitizedFromName = fromName ? sanitizeString(fromName, 255) : undefined;

  const email = await createEmailDraft({
    to: sanitizedTo,
    toName: sanitizedToName,
    from: sanitizedFrom,
    fromName: sanitizedFromName,
    subject: sanitizedSubject,
    bodyHtml,
    bodyText,
    templateType,
    templateDataJson,
    requiresApproval,
    relatedQuoteId,
    relatedInvoiceId,
    relatedJobId,
  });

  routeLogger.info(`Created email draft: ${email.id}`);
  res.status(201).json({
    data: email,
    message: "Email draft created",
  });
}));

/**
 * POST /api/emails/draft/quote/:quoteId
 * Create email draft for a quote
 */
emailsRouter.post("/draft/quote/:quoteId", async (req: Request, res: Response) => {
  try {
    const { quoteId } = req.params;
    const {
      to,
      toName,
      from,
      fromName,
      includeDocument,
      documentFormat,
      companyInfo,
    } = req.body;

    const template = await generateQuoteEmail(quoteId, {
      includeDocument: includeDocument !== false,
      documentFormat: documentFormat || 'pdf',
      companyInfo,
    });

    // Convert attachments to JSON format for storage
    const attachmentsJson = template.attachments
      ? template.attachments.map(att => ({
          filename: att.filename,
          contentType: att.contentType,
          // Note: In production, store attachments separately and reference them
        }))
      : null;

    const email = await createEmailDraft({
      to: to || (await prisma.quote.findUnique({ where: { id: quoteId }, include: { job: { include: { customer: true } }, billingProfile: true } }))?.job.customer.primaryEmail || '',
      toName: toName || undefined,
      from: from || 'info@servicedepartment.com',
      fromName: fromName || 'The Service Department',
      subject: template.subject,
      bodyHtml: template.bodyHtml,
      bodyText: template.bodyText,
      templateType: 'quote',
      templateDataJson: { quoteId },
      requiresApproval: true,
      relatedQuoteId: quoteId,
      attachmentsJson,
    });

    res.status(201).json({
      data: email,
      message: "Quote email draft created",
    });
  } catch (error: any) {
    console.error("Error creating quote email draft:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to create quote email draft",
      },
    });
  }
});

/**
 * POST /api/emails/draft/invoice/:invoiceId
 * Create email draft for an invoice
 */
emailsRouter.post("/draft/invoice/:invoiceId", async (req: Request, res: Response) => {
  try {
    const { invoiceId } = req.params;
    const {
      to,
      toName,
      from,
      fromName,
      includeDocument,
      documentFormat,
      companyInfo,
    } = req.body;

    const template = await generateInvoiceEmail(invoiceId, {
      includeDocument: includeDocument !== false,
      documentFormat: documentFormat || 'pdf',
      companyInfo,
    });

    const attachmentsJson = template.attachments
      ? template.attachments.map(att => ({
          filename: att.filename,
          contentType: att.contentType,
        }))
      : null;

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        job: {
          include: {
            customer: true,
          },
        },
        billingProfile: true,
      },
    });

    const email = await createEmailDraft({
      to: to || invoice?.billingProfile?.billingEmail || invoice?.job.customer.primaryEmail || '',
      toName: toName || invoice?.billingProfile?.billingName || undefined,
      from: from || 'info@servicedepartment.com',
      fromName: fromName || 'The Service Department',
      subject: template.subject,
      bodyHtml: template.bodyHtml,
      bodyText: template.bodyText,
      templateType: 'invoice',
      templateDataJson: { invoiceId },
      requiresApproval: true,
      relatedInvoiceId: invoiceId,
      relatedJobId: invoice?.jobId,
      attachmentsJson,
    });

    res.status(201).json({
      data: email,
      message: "Invoice email draft created",
    });
  } catch (error: any) {
    console.error("Error creating invoice email draft:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to create invoice email draft",
      },
    });
  }
});

/**
 * POST /api/emails/draft/ai
 * Create email draft using AI
 */
emailsRouter.post("/draft/ai", async (req: Request, res: Response) => {
  try {
    const {
      type,
      recipientName,
      jobNumber,
      quoteNumber,
      invoiceNumber,
      notes,
      to,
      from,
      fromName,
    } = req.body;

    if (!type || !to || !from) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "type, to, and from are required",
        },
      });
    }

    const aiDraft = await draftEmailWithAI({
      type,
      recipientName,
      jobNumber,
      quoteNumber,
      invoiceNumber,
      notes,
    });

    const email = await createEmailDraft({
      to,
      toName: recipientName,
      from,
      fromName: fromName || 'The Service Department',
      subject: aiDraft.subject,
      bodyHtml: aiDraft.body,
      bodyText: aiDraft.body,
      templateType: type,
      requiresApproval: true,
    });

    res.status(201).json({
      data: {
        email,
        aiSuggestions: {
          tone: aiDraft.suggestedTone,
        },
      },
      message: "AI email draft created",
    });
  } catch (error: any) {
    console.error("Error creating AI email draft:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to create AI email draft",
      },
    });
  }
});

/**
 * POST /api/emails/:id/approve
 * Approve email for sending
 * Requires admin role
 */
emailsRouter.post("/:id/approve", authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const { approvedBy } = (req as any).body;

    if (!approvedBy) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "approvedBy is required",
        },
      });
    }

    const email = await approveEmail(id, approvedBy);

    res.json({
      data: email,
      message: "Email approved",
    });
  } catch (error: any) {
    console.error("Error approving email:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to approve email",
      },
    });
  }
});

/**
 * POST /api/emails/:id/send
 * Send email
 */
emailsRouter.post("/:id/send", async (req: Request, res: Response) => {
  try {
    if (!isEmailServiceConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "Email service is not configured. Please configure it first.",
        },
      });
    }

    const { id } = req.params;
    const { skipApproval } = req.body;

    const result = await sendEmail(id, { skipApproval });

    if (result.success) {
      res.json({
        data: result,
        message: "Email sent successfully",
      });
    } else {
      res.status(500).json({
        error: {
          code: "SEND_FAILED",
          message: result.error || "Failed to send email",
        },
      });
    }
  } catch (error: any) {
    console.error("Error sending email:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to send email",
      },
    });
  }
});

/**
 * GET /api/emails
 * List all emails
 */
emailsRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { status, templateType, relatedJobId, relatedQuoteId, relatedInvoiceId, folder } = req.query;

    const where: any = {};
    if (status) where.status = status;
    if (templateType) where.templateType = templateType;
    if (relatedJobId) where.relatedJobId = relatedJobId;
    if (relatedQuoteId) where.relatedQuoteId = relatedQuoteId;
    if (relatedInvoiceId) where.relatedInvoiceId = relatedInvoiceId;
    
    // Handle folder parameter - map to appropriate filter
    // Common folders: "inbox", "sent", "drafts", "archived"
    if (folder) {
      const folderValue = sanitizeString(folder as string, 50).toLowerCase();
      switch (folderValue) {
        case 'inbox':
          // Inbox typically means received emails (not sent by us)
          // This would need a 'direction' or 'from' field in the Email model
          // For now, we'll filter by status or use a different approach
          // If no direction field exists, we can use status or other criteria
          where.status = where.status || { not: 'draft' };
          break;
        case 'sent':
          // Sent emails - typically have status 'sent' or 'delivered'
          where.status = 'sent';
          break;
        case 'drafts':
          // Draft emails
          where.status = 'draft';
          break;
        case 'archived':
          // Archived emails - would need an 'archived' field
          // For now, we can use status or a different approach
          where.status = 'archived';
          break;
        default:
          // If folder doesn't match known values, try to use it as a status
          where.status = folderValue;
      }
    }

    const emails = await prisma.email.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    res.json({ data: emails });
  } catch (error: any) {
    console.error("Error fetching emails:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch emails",
      },
    });
  }
});

/**
 * GET /api/emails/:id
 * Get a specific email
 */
emailsRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const email = await prisma.email.findUnique({
      where: { id },
    });

    if (!email) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
    }

    res.json({ data: email });
  } catch (error: any) {
    console.error("Error fetching email:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch email",
      },
    });
  }
});

/**
 * PUT /api/emails/:id
 * Update email draft
 */
emailsRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      to,
      toName,
      from,
      fromName,
      subject,
      bodyHtml,
      bodyText,
    } = req.body;

    const email = await prisma.email.findUnique({
      where: { id },
    });

    if (!email) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
    }

    if (email.status === 'sent') {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: "Cannot update email that has already been sent",
        },
      });
    }

    const updateData: any = {};
    if (to !== undefined) updateData.to = to;
    if (toName !== undefined) updateData.toName = toName;
    if (from !== undefined) updateData.from = from;
    if (fromName !== undefined) updateData.fromName = fromName;
    if (subject !== undefined) updateData.subject = subject;
    if (bodyHtml !== undefined) updateData.bodyHtml = bodyHtml;
    if (bodyText !== undefined) updateData.bodyText = bodyText;

    const updated = await prisma.email.update({
      where: { id },
      data: updateData,
    });

    res.json({ data: updated });
  } catch (error: any) {
    console.error("Error updating email:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update email",
      },
    });
  }
});

/**
 * DELETE /api/emails/:id
 * Delete email draft
 */
emailsRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const email = await prisma.email.findUnique({
      where: { id },
    });

    if (!email) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
    }

    if (email.status === 'sent') {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: "Cannot delete email that has already been sent",
        },
      });
    }

    await prisma.email.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting email:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete email",
      },
    });
  }
});

/**
 * POST /api/emails/:id/improve
 * Improve email content with AI
 */
emailsRouter.post("/:id/improve", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { instructions } = req.body;

    const email = await prisma.email.findUnique({
      where: { id },
    });

    if (!email) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
    }

    if (email.status === 'sent') {
      return res.status(400).json({
        error: {
          code: "INVALID_STATUS",
          message: "Cannot improve email that has already been sent",
        },
      });
    }

    const improvedBody = await improveEmailWithAI(
      email.bodyHtml || email.bodyText || '',
      instructions
    );

    const updated = await prisma.email.update({
      where: { id },
      data: {
        bodyHtml: improvedBody,
        bodyText: improvedBody, // In production, generate text version separately
      },
    });

    res.json({
      data: updated,
      message: "Email content improved",
    });
  } catch (error: any) {
    console.error("Error improving email:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to improve email",
      },
    });
  }
});

