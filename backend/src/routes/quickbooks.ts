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
  generateReconciliationReport,
  getInvoicesNeedingReconciliation,
  getSupplierInvoicesNeedingReconciliation,
} from "../services/reconciliationService";

export const quickbooksRouter = Router();

/**
 * POST /api/quickbooks/configure
 * Configure QuickBooks connection
 */
quickbooksRouter.post("/configure", async (req: Request, res: Response) => {
  try {
    const {
      consumerKey,
      consumerSecret,
      oauthToken,
      oauthTokenSecret,
      realmId,
      useSandbox,
    } = req.body;

    if (!consumerKey || !consumerSecret || !oauthToken || !oauthTokenSecret || !realmId) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "All QuickBooks credentials are required",
        },
      });
    }

    initializeQuickBooksClient(
      consumerKey,
      consumerSecret,
      oauthToken,
      oauthTokenSecret,
      realmId,
      useSandbox !== false
    );

    res.json({
      message: "QuickBooks configured successfully",
      configured: true,
    });
  } catch (error: any) {
    console.error("Error configuring QuickBooks:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to configure QuickBooks",
      },
    });
  }
});

/**
 * GET /api/quickbooks/status
 * Check QuickBooks connection status
 */
quickbooksRouter.get("/status", async (req: Request, res: Response) => {
  try {
    res.json({
      data: {
        configured: isQuickBooksConfigured(),
      },
    });
  } catch (error: any) {
    console.error("Error checking QuickBooks status:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to check QuickBooks status",
      },
    });
  }
});

/**
 * POST /api/quickbooks/invoices/:id/export
 * Export an invoice to QuickBooks
 */
quickbooksRouter.post("/invoices/:id/export", async (req: Request, res: Response) => {
  try {
    if (!isQuickBooksConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "QuickBooks is not configured. Please configure it first.",
        },
      });
    }

    const { id } = req.params;
    const result = await exportInvoiceToQuickBooks(id);

    res.json({
      data: result,
      message: "Invoice exported to QuickBooks successfully",
    });
  } catch (error: any) {
    console.error("Error exporting invoice to QuickBooks:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to export invoice to QuickBooks",
      },
    });
  }
});

/**
 * POST /api/quickbooks/supplier-invoices/:id/export
 * Export a supplier invoice to QuickBooks
 */
quickbooksRouter.post("/supplier-invoices/:id/export", async (req: Request, res: Response) => {
  try {
    if (!isQuickBooksConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "QuickBooks is not configured. Please configure it first.",
        },
      });
    }

    const { id } = req.params;
    const result = await exportSupplierInvoiceToQuickBooks(id);

    res.json({
      data: result,
      message: "Supplier invoice exported to QuickBooks successfully",
    });
  } catch (error: any) {
    console.error("Error exporting supplier invoice to QuickBooks:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to export supplier invoice to QuickBooks",
      },
    });
  }
});

/**
 * POST /api/quickbooks/invoices/:id/sync-payment
 * Sync invoice payment status from QuickBooks
 */
quickbooksRouter.post("/invoices/:id/sync-payment", async (req: Request, res: Response) => {
  try {
    if (!isQuickBooksConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "QuickBooks is not configured.",
        },
      });
    }

    const { id } = req.params;
    const invoice = await syncInvoicePaymentFromQuickBooks(id);

    res.json({
      data: invoice,
      message: "Invoice payment status synced from QuickBooks",
    });
  } catch (error: any) {
    console.error("Error syncing invoice payment:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to sync invoice payment",
      },
    });
  }
});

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

