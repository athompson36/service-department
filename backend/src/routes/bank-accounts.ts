import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import {
  createLinkToken,
  exchangePublicToken,
  syncAccountTransactions,
} from "../services/plaidService";
import {
  findInvoiceMatches,
  autoMatchTransaction,
  unmatchTransaction,
  batchMatchTransactions,
} from "../services/bankMatchingService";
import { authenticateApiKey } from "../middleware/auth";

export const bankAccountsRouter = Router();

// Apply authentication to all bank account routes (sensitive financial data)
bankAccountsRouter.use(authenticateApiKey);

/**
 * POST /api/bank-accounts/link-token
 * Create a Plaid Link token for connecting a bank account
 */
bankAccountsRouter.post("/link-token", async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;

    const { link_token } = await createLinkToken(userId);

    res.json({
      data: {
        linkToken: link_token,
      },
    });
  } catch (error: any) {
    console.error("Error creating link token:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to create link token",
      },
    });
  }
});

/**
 * POST /api/bank-accounts/exchange-token
 * Exchange public token for access token and store bank account
 */
bankAccountsRouter.post("/exchange-token", async (req: Request, res: Response) => {
  try {
    const { publicToken, accountName } = req.body;

    if (!publicToken) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "publicToken is required",
        },
      });
    }

    const result = await exchangePublicToken(publicToken, accountName);

    res.json({
      data: result,
      message: "Bank account connected successfully",
    });
  } catch (error: any) {
    console.error("Error exchanging token:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to exchange token",
      },
    });
  }
});

/**
 * GET /api/bank-accounts
 * List all bank accounts
 */
bankAccountsRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { activeOnly } = req.query;

    const where: any = {};
    if (activeOnly === "true") {
      where.isActive = true;
    }

    const accounts = await prisma.bankAccount.findMany({
      where,
      include: {
        _count: {
          select: {
            transactions: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json({ data: accounts });
  } catch (error: any) {
    console.error("Error fetching bank accounts:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch bank accounts",
      },
    });
  }
});

/**
 * GET /api/bank-accounts/:id
 * Get a specific bank account
 */
bankAccountsRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const account = await prisma.bankAccount.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            transactions: true,
          },
        },
      },
    });

    if (!account) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Bank account not found",
        },
      });
    }

    res.json({ data: account });
  } catch (error: any) {
    console.error("Error fetching bank account:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch bank account",
      },
    });
  }
});

/**
 * POST /api/bank-accounts/:id/sync
 * Sync transactions for a bank account
 */
bankAccountsRouter.post("/:id/sync", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const result = await syncAccountTransactions(id);

    res.json({
      data: result,
      message: "Transactions synced successfully",
    });
  } catch (error: any) {
    console.error("Error syncing transactions:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to sync transactions",
      },
    });
  }
});

/**
 * GET /api/bank-accounts/:id/transactions
 * Get transactions for a bank account
 */
bankAccountsRouter.get("/:id/transactions", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { startDate, endDate, matched, limit } = req.query;

    const where: any = {
      accountId: id,
    };

    if (startDate || endDate) {
      where.postedAt = {};
      if (startDate) where.postedAt.gte = new Date(startDate as string);
      if (endDate) where.postedAt.lte = new Date(endDate as string);
    }

    if (matched === "true") {
      where.matchedInvoiceId = { not: null };
    } else if (matched === "false") {
      where.matchedInvoiceId = null;
    }

    const transactions = await prisma.bankTransaction.findMany({
      where,
      orderBy: {
        postedAt: "desc",
      },
      take: limit ? parseInt(limit as string) : undefined,
    });

    res.json({ data: transactions });
  } catch (error: any) {
    console.error("Error fetching transactions:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch transactions",
      },
    });
  }
});

/**
 * GET /api/bank-accounts/:id/transactions/:transactionId/matches
 * Find potential invoice matches for a transaction
 */
bankAccountsRouter.get("/:id/transactions/:transactionId/matches", async (req: Request, res: Response) => {
  try {
    const { transactionId } = req.params;

    const matches = await findInvoiceMatches(transactionId);

    res.json({
      data: matches,
      summary: {
        count: matches.length,
        bestMatch: matches.length > 0 ? matches[0] : null,
      },
    });
  } catch (error: any) {
    console.error("Error finding matches:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to find matches",
      },
    });
  }
});

/**
 * POST /api/bank-accounts/:id/transactions/:transactionId/match
 * Match a transaction to an invoice
 */
bankAccountsRouter.post("/:id/transactions/:transactionId/match", async (req: Request, res: Response) => {
  try {
    const { transactionId } = req.params;
    const { invoiceId, confidence } = req.body;

    if (!invoiceId) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "invoiceId is required",
        },
      });
    }

    const result = await autoMatchTransaction(transactionId, invoiceId, confidence);

    res.json({
      data: result,
      message: "Transaction matched successfully",
    });
  } catch (error: any) {
    console.error("Error matching transaction:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to match transaction",
      },
    });
  }
});

/**
 * POST /api/bank-accounts/:id/transactions/:transactionId/unmatch
 * Unmatch a transaction from an invoice
 */
bankAccountsRouter.post("/:id/transactions/:transactionId/unmatch", async (req: Request, res: Response) => {
  try {
    const { transactionId } = req.params;

    const result = await unmatchTransaction(transactionId);

    res.json({
      data: result,
      message: "Transaction unmatched successfully",
    });
  } catch (error: any) {
    console.error("Error unmatching transaction:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to unmatch transaction",
      },
    });
  }
});

/**
 * POST /api/bank-accounts/:id/batch-match
 * Batch match multiple transactions
 */
bankAccountsRouter.post("/:id/batch-match", async (req: Request, res: Response) => {
  try {
    const { transactionIds, minConfidence } = req.body;

    if (!transactionIds || !Array.isArray(transactionIds)) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "transactionIds array is required",
        },
      });
    }

    const result = await batchMatchTransactions(transactionIds, minConfidence || 80);

    res.json({
      data: result,
      message: "Batch matching completed",
    });
  } catch (error: any) {
    console.error("Error batch matching:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to batch match transactions",
      },
    });
  }
});

/**
 * PUT /api/bank-accounts/:id
 * Update a bank account
 */
bankAccountsRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, isActive } = req.body;

    const account = await prisma.bankAccount.findUnique({
      where: { id },
    });

    if (!account) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Bank account not found",
        },
      });
    }

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (isActive !== undefined) updateData.isActive = isActive;

    const updated = await prisma.bankAccount.update({
      where: { id },
      data: updateData,
    });

    res.json({ data: updated });
  } catch (error: any) {
    console.error("Error updating bank account:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update bank account",
      },
    });
  }
});

/**
 * DELETE /api/bank-accounts/:id
 * Delete a bank account
 */
bankAccountsRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const account = await prisma.bankAccount.findUnique({
      where: { id },
    });

    if (!account) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Bank account not found",
        },
      });
    }

    await prisma.bankAccount.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting bank account:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete bank account",
      },
    });
  }
});


