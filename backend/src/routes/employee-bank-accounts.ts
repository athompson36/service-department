/**
 * Employee Bank Account Routes
 * Manage employee bank accounts for direct deposit
 */

import { Router } from 'express';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError, NotFoundError, ForbiddenError } from '../utils/errors';
import { authenticateApiKey } from '../middleware/auth';
import { encryptionService } from '../services/encryptionService';

const router = Router();
const routeLogger = logger.withContext('EmployeeBankAccountRoute');

function maskEncryptedAccountNumber(encryptedOrPlain: string | null | undefined): string | null {
  if (!encryptedOrPlain) return null;
  try {
    const plain = encryptionService.isEncrypted(encryptedOrPlain)
      ? encryptionService.decrypt(encryptedOrPlain)
      : encryptedOrPlain;
    return `****${plain.slice(-4)}`;
  } catch {
    return '****';
  }
}

/**
 * GET /api/employee-bank-accounts
 * List bank accounts (for current user or all if admin)
 */
router.get(
  '/',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { userId } = req.query;
    const currentUserId = (req as any).user?.id;
    const isAdmin = (req as any).user?.role === 'admin';

    const where: any = {};
    if (isAdmin) {
      if (userId) {
        where.userId = String(userId);
      }
    } else {
      if (userId && String(userId) !== currentUserId) {
        throw new ForbiddenError('You can only view your own bank accounts');
      }
      where.userId = currentUserId;
    }

    const accounts = await prisma.employeeBankAccount.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: [
        { isPrimary: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    // Decrypt and mask account numbers (show only last 4 digits of actual number)
    const maskedAccounts = accounts.map((account: any) => ({
      ...account,
      accountNumber: maskEncryptedAccountNumber(account.accountNumber),
      routingNumber: account.routingNumber ? '****' : null,
    }));

    res.json(maskedAccounts);
  })
);

/**
 * GET /api/employee-bank-accounts/:id
 * Get bank account details
 */
router.get(
  '/:id',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { id } = req.params;
    const currentUserId = (req as any).user?.id;

    const account = await prisma.employeeBankAccount.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!account) {
      throw new NotFoundError(`Bank account ${id} not found`);
    }

    // Check permissions: owner or admin
    const isAdmin = (req as any).user?.role === 'admin';
    if (!isAdmin && account.userId !== currentUserId) {
      throw new ForbiddenError('You do not have permission to view this bank account');
    }

    // Mask account number
    const maskedAccount = {
      ...account,
      accountNumber: maskEncryptedAccountNumber(account.accountNumber),
      routingNumber: account.routingNumber ? '****' : null,
    };

    res.json(maskedAccount);
  })
);

/**
 * POST /api/employee-bank-accounts
 * Create a new bank account
 */
router.post(
  '/',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const {
      userId,
      accountType,
      routingNumber,
      accountNumber,
      accountName,
      bankName,
      isPrimary,
    } = req.body;

    const currentUserId = (req as any).user?.id;
    const isAdmin = (req as any).user?.role === 'admin';
    const targetUserId = isAdmin ? (userId || currentUserId) : currentUserId;

    if (!isAdmin && userId && userId !== currentUserId) {
      throw new ForbiddenError('You can only create bank accounts for yourself');
    }

    if (!targetUserId) {
      throw new ValidationError('userId is required');
    }

    if (!accountType || !routingNumber || !accountNumber || !accountName) {
      throw new ValidationError('accountType, routingNumber, accountNumber, and accountName are required');
    }

    // Validate routing number (9 digits)
    if (!/^\d{9}$/.test(routingNumber)) {
      throw new ValidationError('Routing number must be 9 digits');
    }

    // Validate account number
    if (!/^\d+$/.test(accountNumber)) {
      throw new ValidationError('Account number must be numeric');
    }

    // If this is primary, unset other primary accounts
    if (isPrimary) {
      await prisma.employeeBankAccount.updateMany({
        where: {
          userId: targetUserId,
          isPrimary: true,
        },
        data: {
          isPrimary: false,
        },
      });
    }

    // Encrypt sensitive data
    const encryptedRouting = await encryptionService.encrypt(routingNumber);
    const encryptedAccount = await encryptionService.encrypt(accountNumber);

    const account = await prisma.employeeBankAccount.create({
      data: {
        userId: targetUserId,
        accountType,
        routingNumber: encryptedRouting,
        accountNumber: encryptedAccount,
        accountName,
        bankName,
        isPrimary: isPrimary || false,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Mask in response
    const maskedAccount = {
      ...account,
      accountNumber: `****${accountNumber.slice(-4)}`,
      routingNumber: '****',
    };

    res.status(201).json(maskedAccount);
  })
);

/**
 * PUT /api/employee-bank-accounts/:id
 * Update bank account
 */
router.put(
  '/:id',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { id } = req.params;
    const {
      accountType,
      routingNumber,
      accountNumber,
      accountName,
      bankName,
      isPrimary,
      isActive,
    } = req.body;

    const account = await prisma.employeeBankAccount.findUnique({
      where: { id },
    });

    if (!account) {
      throw new NotFoundError(`Bank account ${id} not found`);
    }

    const currentUserId = (req as any).user?.id;
    const isAdmin = (req as any).user?.role === 'admin';
    if (!isAdmin && account.userId !== currentUserId) {
      throw new ForbiddenError('You do not have permission to update this bank account');
    }

    const updateData: any = {};
    if (accountType) updateData.accountType = accountType;
    if (accountName) updateData.accountName = accountName;
    if (bankName !== undefined) updateData.bankName = bankName;
    if (isActive !== undefined) updateData.isActive = isActive;

    // Encrypt if routing/account numbers are provided
    if (routingNumber) {
      if (!/^\d{9}$/.test(routingNumber)) {
        throw new ValidationError('Routing number must be 9 digits');
      }
      updateData.routingNumber = await encryptionService.encrypt(routingNumber);
    }

    if (accountNumber) {
      if (!/^\d+$/.test(accountNumber)) {
        throw new ValidationError('Account number must be numeric');
      }
      updateData.accountNumber = await encryptionService.encrypt(accountNumber);
    }

    // Handle primary account change
    if (isPrimary && !account.isPrimary) {
      await prisma.employeeBankAccount.updateMany({
        where: {
          userId: account.userId,
          isPrimary: true,
          id: { not: id },
        },
        data: {
          isPrimary: false,
        },
      });
      updateData.isPrimary = true;
    }

    const updated = await prisma.employeeBankAccount.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Mask in response
    const maskedAccount = {
      ...updated,
      accountNumber: accountNumber
        ? `****${accountNumber.slice(-4)}`
        : maskEncryptedAccountNumber(updated.accountNumber),
      routingNumber: '****',
    };

    res.json(maskedAccount);
  })
);

/**
 * DELETE /api/employee-bank-accounts/:id
 * Delete bank account
 */
router.delete(
  '/:id',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { id } = req.params;

    const account = await prisma.employeeBankAccount.findUnique({
      where: { id },
    });

    if (!account) {
      throw new NotFoundError(`Bank account ${id} not found`);
    }

    const currentUserId = (req as any).user?.id;
    const isAdmin = (req as any).user?.role === 'admin';
    if (!isAdmin && account.userId !== currentUserId) {
      throw new ForbiddenError('You do not have permission to delete this bank account');
    }

    // Check if account is used in any payroll entries
    const usedInPayroll = await prisma.payrollEntry.count({
      where: {
        bankAccountId: id,
        paymentStatus: { not: 'paid' },
      },
    });

    if (usedInPayroll > 0) {
      throw new ValidationError('Cannot delete bank account that is used in pending payroll');
    }

    await prisma.employeeBankAccount.delete({
      where: { id },
    });

    res.status(204).send();
  })
);

export default router;

