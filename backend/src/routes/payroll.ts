/**
 * Payroll Routes
 * Comprehensive payroll management API
 */

import { Router } from 'express';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError, NotFoundError } from '../utils/errors';
import { authenticateApiKey } from '../middleware/auth';
import {
  createPayrollRun,
  processPayrollPayments,
  calculatePayrollEntry,
  PayrollCalculationOptions,
} from '../services/payrollService';

const router = Router();
const routeLogger = logger.withContext('PayrollRoute');

/**
 * GET /api/payroll/runs
 * List all payroll runs
 */
router.get(
  '/runs',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { status, startDate, endDate, limit = 50, offset = 0 } = req.query;

    const where: any = {};
    if (status) where.status = status;
    if (startDate || endDate) {
      where.payDate = {};
      if (startDate) where.payDate.gte = new Date(startDate as string);
      if (endDate) where.payDate.lte = new Date(endDate as string);
    }

    const [runs, total] = await Promise.all([
      prisma.payrollRun.findMany({
        where,
        include: {
          entries: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
        },
        orderBy: { payDate: 'desc' },
        take: Number(limit),
        skip: Number(offset),
      }),
      prisma.payrollRun.count({ where }),
    ]);

    res.json({
      runs,
      total,
      limit: Number(limit),
      offset: Number(offset),
    });
  })
);

/**
 * GET /api/payroll/runs/:id
 * Get payroll run details
 */
router.get(
  '/runs/:id',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { id } = req.params;

    const payrollRun = await prisma.payrollRun.findUnique({
      where: { id },
      include: {
        entries: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                employeeId: true,
              },
            },
            deductions: true,
            timeCards: {
              include: {
                job: {
                  select: {
                    id: true,
                    jobNumber: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!payrollRun) {
      throw new NotFoundError(`Payroll run ${id} not found`);
    }

    res.json(payrollRun);
  })
);

/**
 * POST /api/payroll/runs
 * Create a new payroll run
 */
router.post(
  '/runs',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const {
      periodStart,
      periodEnd,
      payDate,
      employeeIds,
      includeUnapprovedTime,
      overtimeThreshold,
      doubleTimeThreshold,
      overtimeMultiplier,
      doubleTimeMultiplier,
    } = req.body;

    if (!periodStart || !periodEnd || !payDate) {
      throw new ValidationError('periodStart, periodEnd, and payDate are required');
    }

    const options: PayrollCalculationOptions = {
      periodStart: new Date(periodStart),
      periodEnd: new Date(periodEnd),
      payDate: new Date(payDate),
      includeUnapprovedTime: includeUnapprovedTime || false,
      overtimeThreshold: overtimeThreshold || 40,
      doubleTimeThreshold: doubleTimeThreshold || 60,
      overtimeMultiplier: overtimeMultiplier || 1.5,
      doubleTimeMultiplier: doubleTimeMultiplier || 2.0,
    };

    const payrollRunId = await createPayrollRun(options, employeeIds);

    const payrollRun = await prisma.payrollRun.findUnique({
      where: { id: payrollRunId },
      include: {
        entries: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    res.status(201).json(payrollRun);
  })
);

/**
 * POST /api/payroll/runs/:id/approve
 * Approve a payroll run
 */
router.post(
  '/runs/:id/approve',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { id } = req.params;
    const userId = (req as any).user?.id || 'system';

    const payrollRun = await prisma.payrollRun.findUnique({
      where: { id },
    });

    if (!payrollRun) {
      throw new NotFoundError(`Payroll run ${id} not found`);
    }

    if (payrollRun.status !== 'calculated') {
      throw new ValidationError('Payroll run must be calculated before approval');
    }

    const updated = await prisma.payrollRun.update({
      where: { id },
      data: {
        status: 'approved',
        approvedBy: userId,
        approvedAt: new Date(),
      },
    });

    res.json(updated);
  })
);

/**
 * POST /api/payroll/runs/:id/process
 * Process payroll payments
 */
router.post(
  '/runs/:id/process',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { id } = req.params;
    const { paymentMethod = 'direct_deposit' } = req.body;

    await processPayrollPayments(id, paymentMethod);

    const payrollRun = await prisma.payrollRun.findUnique({
      where: { id },
      include: {
        entries: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    res.json(payrollRun);
  })
);

/**
 * GET /api/payroll/entries/:id
 * Get payroll entry details
 */
router.get(
  '/entries/:id',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { id } = req.params;

    const entry = await prisma.payrollEntry.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            employeeId: true,
          },
        },
        payrollRun: true,
        deductions: true,
        timeCards: {
          include: {
            job: {
              select: {
                id: true,
                jobNumber: true,
                customer: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        },
        bankAccount: true,
      },
    });

    if (!entry) {
      throw new NotFoundError(`Payroll entry ${id} not found`);
    }

    res.json(entry);
  })
);

/**
 * GET /api/payroll/employees/:userId/history
 * Get payroll history for an employee
 */
router.get(
  '/employees/:userId/history',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const { userId } = req.params;
    const { startDate, endDate, limit = 50, offset = 0 } = req.query;

    const where: any = { userId };
    if (startDate || endDate) {
      where.payrollRun = {
        payDate: {},
      };
      if (startDate) where.payrollRun.payDate.gte = new Date(startDate as string);
      if (endDate) where.payrollRun.payDate.lte = new Date(endDate as string);
    }

    const [entries, total] = await Promise.all([
      prisma.payrollEntry.findMany({
        where,
        include: {
          payrollRun: true,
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
  })
);

/**
 * POST /api/payroll/calculate
 * Calculate payroll for an employee (preview)
 */
router.post(
  '/calculate',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const {
      userId,
      periodStart,
      periodEnd,
      payDate,
      includeUnapprovedTime,
      overtimeThreshold,
      doubleTimeThreshold,
      overtimeMultiplier,
      doubleTimeMultiplier,
    } = req.body;

    if (!userId || !periodStart || !periodEnd || !payDate) {
      throw new ValidationError('userId, periodStart, periodEnd, and payDate are required');
    }

    const options: PayrollCalculationOptions = {
      periodStart: new Date(periodStart),
      periodEnd: new Date(periodEnd),
      payDate: new Date(payDate),
      includeUnapprovedTime: includeUnapprovedTime || false,
      overtimeThreshold: overtimeThreshold || 40,
      doubleTimeThreshold: doubleTimeThreshold || 60,
      overtimeMultiplier: overtimeMultiplier || 1.5,
      doubleTimeMultiplier: doubleTimeMultiplier || 2.0,
    };

    const calculation = await calculatePayrollEntry(userId, options);

    res.json(calculation);
  })
);

export default router;

