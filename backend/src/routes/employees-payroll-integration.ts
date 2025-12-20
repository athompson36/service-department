/**
 * Employee Payroll Integration Routes
 * Additional payroll-related endpoints for employees route
 */

import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { AuthenticatedRequest, authenticateApiKey } from '../middleware/auth';
import { asyncHandler, NotFoundError, ValidationError, ForbiddenError } from '../utils/errors';

export const employeesPayrollRouter = Router();

/**
 * GET /api/employees/:id/payroll-history
 * Get payroll history for an employee
 */
employeesPayrollRouter.get('/:id/payroll-history', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  const { startDate, endDate, limit = 50, offset = 0 } = (req as any).query;

  // Check permissions
  if (req.user?.id !== id && req.user?.role !== 'admin') {
    throw new ForbiddenError('You can only view your own payroll history');
  }

  const where: any = { userId: id };
  if (startDate || endDate) {
    where.payrollRun = {
      payDate: {},
    };
    if (startDate) where.payrollRun.payDate.gte = new Date(startDate);
    if (endDate) where.payrollRun.payDate.lte = new Date(endDate);
  }

  const [entries, total] = await Promise.all([
    prisma.payrollEntry.findMany({
      where,
      include: {
        payrollRun: {
          select: {
            id: true,
            runNumber: true,
            periodStart: true,
            periodEnd: true,
            payDate: true,
            status: true,
          },
        },
        deductions: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: Number(limit),
      skip: Number(offset),
    }),
    prisma.payrollEntry.count({ where }),
  ]);

  res.json({
    entries,
    total,
    limit: Number(limit),
    offset: Number(offset),
  });
}));

/**
 * GET /api/employees/:id/bank-accounts
 * Get bank accounts for an employee
 */
employeesPayrollRouter.get('/:id/bank-accounts', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;

  // Check permissions
  if (req.user?.id !== id && req.user?.role !== 'admin') {
    throw new ForbiddenError('You can only view your own bank accounts');
  }

  const accounts = await prisma.employeeBankAccount.findMany({
    where: {
      userId: id,
      isActive: true,
    },
    orderBy: [
      { isPrimary: 'desc' },
      { createdAt: 'desc' },
    ],
  });

  // Mask account numbers
  const maskedAccounts = accounts.map((account: any) => ({
    ...account,
    accountNumber: account.accountNumber ? `****${account.accountNumber.slice(-4)}` : null,
    routingNumber: account.routingNumber ? '****' : null,
  }));

  res.json(maskedAccounts);
}));

