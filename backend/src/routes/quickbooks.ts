import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { authenticateApiKey, AuthenticatedRequest } from "../middleware/auth";
import { requireAdmin } from "../middleware/authorization";
import {
  initializeQuickBooksClient,
  isQuickBooksConfigured,
  exportInvoiceToQuickBooks,
  exportSupplierInvoiceToQuickBooks,
  syncInvoicePaymentFromQuickBooks,
  importEmployeesFromQuickBooks,
} from "../services/quickbooksService";
import {
  syncChartOfAccounts,
  getAccountMappings,
} from "../services/chartOfAccountsService";
import { getChartOfAccounts } from "../services/quickbooksService";
import {
  syncPaymentsFromQuickBooks,
  syncCustomersToQuickBooks,
  getChartOfAccountsMapping,
  updateChartOfAccountsMapping,
} from "../services/quickbooksSyncService";
import {
  generateReconciliationReport,
  getInvoicesNeedingReconciliation,
  getSupplierInvoicesNeedingReconciliation,
} from "../services/reconciliationService";
import { validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";

export const quickbooksRouter = Router();
const routeLogger = logger.withContext('QuickBooksRoute');

/**
 * POST /api/quickbooks/configure
 * Configure QuickBooks connection
 */
quickbooksRouter.post("/configure", asyncHandler(async (req: Request, res: Response) => {
  const {
    consumerKey,
    consumerSecret,
    oauthToken,
    oauthTokenSecret,
    realmId,
    useSandbox,
  } = req.body;
  
  routeLogger.debug('Configuring QuickBooks connection');

  if (!consumerKey || !consumerSecret || !oauthToken || !oauthTokenSecret || !realmId) {
    throw new ValidationError('All QuickBooks credentials are required');
  }

  // Sanitize inputs
  const sanitizedConsumerKey = sanitizeString(consumerKey, 255);
  const sanitizedConsumerSecret = sanitizeString(consumerSecret, 255);
  const sanitizedOauthToken = sanitizeString(oauthToken, 500);
  const sanitizedOauthTokenSecret = sanitizeString(oauthTokenSecret, 500);
  const sanitizedRealmId = sanitizeString(realmId, 100);

  initializeQuickBooksClient(
    sanitizedConsumerKey,
    sanitizedConsumerSecret,
    sanitizedOauthToken,
    sanitizedOauthTokenSecret,
    sanitizedRealmId,
    useSandbox !== false
  );

  routeLogger.info('QuickBooks configured successfully');
  res.json({
    message: "QuickBooks configured successfully",
    configured: true,
  });
}));

/**
 * GET /api/quickbooks/status
 * Check QuickBooks connection status
 */
quickbooksRouter.get("/status", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Checking QuickBooks status');
  
  const configured = isQuickBooksConfigured();
  
  routeLogger.info('QuickBooks status checked', { configured });
  res.json({
    data: {
      configured,
    },
  });
}));

/**
 * POST /api/quickbooks/invoices/:id/export
 * Export an invoice to QuickBooks
 */
quickbooksRouter.post("/invoices/:id/export", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Exporting invoice to QuickBooks: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  if (!isQuickBooksConfigured()) {
    throw new ValidationError('QuickBooks is not configured. Please configure it first.');
  }

  const result = await exportInvoiceToQuickBooks(id);

  routeLogger.info(`Exported invoice to QuickBooks: ${id}`);
  res.json({
    data: result,
    message: "Invoice exported to QuickBooks successfully",
  });
}));

/**
 * POST /api/quickbooks/supplier-invoices/:id/export
 * Export a supplier invoice to QuickBooks
 */
quickbooksRouter.post("/supplier-invoices/:id/export", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Exporting supplier invoice to QuickBooks: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier invoice ID format');
  }

  if (!isQuickBooksConfigured()) {
    throw new ValidationError('QuickBooks is not configured. Please configure it first.');
  }

  const result = await exportSupplierInvoiceToQuickBooks(id);

  routeLogger.info(`Exported supplier invoice to QuickBooks: ${id}`);
}));

/**
 * POST /api/quickbooks/invoices/:id/sync-payment
 * Sync invoice payment status from QuickBooks
 */
quickbooksRouter.post("/invoices/:id/sync-payment", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Syncing invoice payment from QuickBooks: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid invoice ID format');
  }

  if (!isQuickBooksConfigured()) {
    throw new ValidationError('QuickBooks is not configured.');
  }

  const invoice = await syncInvoicePaymentFromQuickBooks(id);

  routeLogger.info(`Synced invoice payment from QuickBooks: ${id}`);
  res.json({
    data: invoice,
    message: "Invoice payment status synced from QuickBooks",
  });
}));

/**
 * GET /api/quickbooks/chart-of-accounts
 * Get chart of accounts from QuickBooks
 */
quickbooksRouter.get("/chart-of-accounts", async (req: Request, res: Response) => {
  try {
    if (!isQuickBooksConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "QuickBooks is not configured.",
        },
      });
    }

    const result = await syncChartOfAccounts();

    res.json({
      data: result,
    });
  } catch (error: any) {
    console.error("Error fetching chart of accounts:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to fetch chart of accounts",
      },
    });
  }
});

/**
 * GET /api/quickbooks/account-mappings
 * Get account mappings
 */
quickbooksRouter.get("/account-mappings", async (req: Request, res: Response) => {
  try {
    const mappings = await getAccountMappings();

    res.json({
      data: mappings,
    });
  } catch (error: any) {
    console.error("Error fetching account mappings:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch account mappings",
      },
    });
  }
});

/**
 * GET /api/quickbooks/reconciliation
 * Generate reconciliation report
 */
quickbooksRouter.get("/reconciliation", async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const report = await generateReconciliationReport(
      startDate ? new Date(startDate as string) : undefined,
      endDate ? new Date(endDate as string) : undefined
    );

    res.json({
      data: report,
    });
  } catch (error: any) {
    console.error("Error generating reconciliation report:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to generate reconciliation report",
      },
    });
  }
});

/**
 * GET /api/quickbooks/reconciliation/pending
 * Get items needing reconciliation
 */
quickbooksRouter.get("/reconciliation/pending", async (req: Request, res: Response) => {
  try {
    const invoices = await getInvoicesNeedingReconciliation();
    const supplierInvoices = await getSupplierInvoicesNeedingReconciliation();

    res.json({
      data: {
        invoices,
        supplierInvoices,
        summary: {
          invoicesCount: invoices.length,
          supplierInvoicesCount: supplierInvoices.length,
        },
      },
    });
  } catch (error: any) {
    console.error("Error fetching pending reconciliation items:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch pending reconciliation items",
      },
    });
  }
});

/**
 * POST /api/quickbooks/batch-export
 * Batch export multiple invoices to QuickBooks
 */
quickbooksRouter.post("/batch-export", async (req: Request, res: Response) => {
  try {
    if (!isQuickBooksConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "QuickBooks is not configured.",
        },
      });
    }

    const { invoiceIds, supplierInvoiceIds } = req.body;

    const results: any = {
      invoices: {
        success: [],
        failed: [],
      },
      supplierInvoices: {
        success: [],
        failed: [],
      },
    };

    // Export invoices
    if (invoiceIds && Array.isArray(invoiceIds)) {
      for (const invoiceId of invoiceIds) {
        try {
          const result = await exportInvoiceToQuickBooks(invoiceId);
          results.invoices.success.push({ invoiceId, ...result });
        } catch (error: any) {
          results.invoices.failed.push({ invoiceId, error: error.message });
        }
      }
    }

    // Export supplier invoices
    if (supplierInvoiceIds && Array.isArray(supplierInvoiceIds)) {
      for (const supplierInvoiceId of supplierInvoiceIds) {
        try {
          const result = await exportSupplierInvoiceToQuickBooks(supplierInvoiceId);
          results.supplierInvoices.success.push({ supplierInvoiceId, ...result });
        } catch (error: any) {
          results.supplierInvoices.failed.push({ supplierInvoiceId, error: error.message });
        }
      }
    }

    res.json({
      data: results,
      message: "Batch export completed",
    });
  } catch (error: any) {
    console.error("Error batch exporting:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to batch export",
      },
    });
  }
});

/**
 * POST /api/quickbooks/employees/import
 * Import employees from QuickBooks (Admin only)
 */
quickbooksRouter.post("/employees/import", authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!isQuickBooksConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "QuickBooks is not configured.",
        },
      });
    }

    const result = await importEmployeesFromQuickBooks();

    res.json({
      data: result,
      message: `Import completed: ${result.imported} created, ${result.updated} updated, ${result.failed} failed`,
    });
  } catch (error: any) {
    console.error("Error importing employees from QuickBooks:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to import employees from QuickBooks",
      },
    });
  }
});

