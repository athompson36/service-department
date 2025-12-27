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
import { validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";

export const bankAccountsRouter = Router();
const routeLogger = logger.withContext('BankAccountsRoute');

// Apply authentication to all bank account routes (sensitive financial data)
bankAccountsRouter.use(authenticateApiKey);

/**
 * POST /api/bank-accounts/link-token
 * Create a Plaid Link token for connecting a bank account
 */
bankAccountsRouter.post("/link-token", asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.body;
  
  routeLogger.debug('Creating Plaid link token', { userId });

  // Validate userId if provided
  if (userId && !validateId(userId)) {
    throw new ValidationError('Invalid user ID format');
  }

  const { link_token } = await createLinkToken(userId);

  routeLogger.info('Plaid link token created');
  res.json({
    data: {
      linkToken: link_token,
    },
  });
}));

/**
 * POST /api/bank-accounts/exchange-token
 * Exchange public token for access token and store bank account
 */
bankAccountsRouter.post("/exchange-token", asyncHandler(async (req: Request, res: Response) => {
  const { publicToken, accountName } = req.body;
  
  routeLogger.debug('Exchanging Plaid public token');

  if (!publicToken) {
    throw new ValidationError('publicToken is required');
  }

  // Sanitize account name if provided
  const sanitizedAccountName = accountName ? sanitizeString(accountName, 255) : undefined;

  const result = await exchangePublicToken(publicToken, sanitizedAccountName);

  routeLogger.info('Bank account connected successfully');
  res.json({
    data: result,
    message: "Bank account connected successfully",
  });
}));

/**
 * POST /api/bank-accounts
 * Create a bank account directly (manual entry, not via Plaid)
 */
bankAccountsRouter.post("/", asyncHandler(async (req: Request, res: Response) => {
  const { name, institutionName, accountType, accountSubtype, mask, isActive } = req.body;
  
  routeLogger.debug('Creating bank account', { name, institutionName, accountType });

  if (!name) {
    throw new ValidationError('name is required');
  }

  // Sanitize inputs
  const sanitizedName = sanitizeString(name, 255);
  const sanitizedInstitutionName = institutionName ? sanitizeString(institutionName, 255) : null;
  const sanitizedAccountType = accountType ? sanitizeString(accountType, 50) : null;
  const sanitizedAccountSubtype = accountSubtype ? sanitizeString(accountSubtype, 50) : null;
  const sanitizedMask = mask ? sanitizeString(mask, 10) : null;

  // Create bank account
  const bankAccount = await prisma.bankAccount.create({
    data: {
      name: sanitizedName,
      institutionName: sanitizedInstitutionName,
      accountType: sanitizedAccountType,
      accountSubtype: sanitizedAccountSubtype,
      mask: sanitizedMask,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      // Plaid fields remain null for manually created accounts
      plaidItemId: null,
      plaidAccountId: null,
      plaidAccessToken: null,
    },
    include: {
      _count: {
        select: {
          transactions: true,
        },
      },
    },
  });

  routeLogger.info('Bank account created', { accountId: bankAccount.id });
  res.status(201).json({
    data: bankAccount,
    message: "Bank account created successfully",
  });
}));

/**
 * GET /api/bank-accounts
 * List all bank accounts
 */
bankAccountsRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  const { activeOnly } = req.query;
  
  routeLogger.debug('Fetching bank accounts', { activeOnly });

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

  routeLogger.info(`Fetched ${accounts.length} bank accounts`);
  res.json({ data: accounts });
}));

/**
 * GET /api/bank-accounts/:id
 * Get a specific bank account
 */
bankAccountsRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching bank account: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid bank account ID format');
  }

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
    throw new NotFoundError('Bank account', id);
  }

  routeLogger.info(`Fetched bank account: ${id}`);
  res.json({ data: account });
}));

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


