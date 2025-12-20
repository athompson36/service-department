/**
 * Data Validation Routes
 * API endpoints for validating data integrity
 */

import { Router, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { asyncHandler, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import prisma from '../lib/prisma';
import { validateId } from '../utils/validation';

const validationRouter = Router();
const routeLogger = logger.withContext('DataValidationRoutes');

// All routes require authentication and admin access
validationRouter.use(authenticateApiKey);
validationRouter.use(requireAdmin);

/**
 * POST /api/data-validation/validate-entity
 * Validate a specific entity
 */
validationRouter.post('/validate-entity', asyncHandler(async (req, res: Response) => {
  const { entityType, entityId } = req.body;

  if (!entityType || !entityId) {
    throw new ValidationError('entityType and entityId are required');
  }

  if (!validateId(entityId)) {
    throw new ValidationError('Invalid entityId format');
  }

  routeLogger.debug('Validating entity', { entityType, entityId });

  const validTypes = ['customer', 'job', 'quote', 'invoice', 'part', 'supplier', 'user'];
  if (!validTypes.includes(entityType.toLowerCase())) {
    throw new ValidationError(`Invalid entityType. Must be one of: ${validTypes.join(', ')}`);
  }

  const issues: string[] = [];

  try {
    switch (entityType.toLowerCase()) {
      case 'customer': {
        const customer = await prisma.customer.findUnique({
          where: { id: entityId },
          include: { jobs: true, billingProfiles: true },
        });

        if (!customer) {
          issues.push('Customer not found');
        } else {
          // Validate customer data
          if (!customer.name || customer.name.trim() === '') {
            issues.push('Customer name is required');
          }
          if (customer.primaryEmail && !customer.primaryEmail.includes('@')) {
            issues.push('Invalid email format');
          }
        }
        break;
      }

      case 'job': {
        const job = await prisma.job.findUnique({
          where: { id: entityId },
          include: { customer: true, invoices: true, quotes: true },
        });

        if (!job) {
          issues.push('Job not found');
        } else {
          // Validate job data
          if (!job.customerId) {
            issues.push('Job must have a customer');
          }
          if (!job.jobSiteAddressLine1 || job.jobSiteAddressLine1.trim() === '') {
            issues.push('Job site address is required');
          }
          if (!job.city || job.city.trim() === '') {
            issues.push('Job city is required');
          }
          if (!job.state || job.state.trim() === '') {
            issues.push('Job state is required');
          }
        }
        break;
      }

      case 'quote': {
        const quote = await prisma.quote.findUnique({
          where: { id: entityId },
          include: { job: true },
        });

        if (!quote) {
          issues.push('Quote not found');
        } else {
          if (!quote.jobId) {
            issues.push('Quote must have a job');
          }
          if (quote.total < 0) {
            issues.push('Quote total cannot be negative');
          }
        }
        break;
      }

      case 'invoice': {
        const invoice = await prisma.invoice.findUnique({
          where: { id: entityId },
          include: { job: true },
        });

        if (!invoice) {
          issues.push('Invoice not found');
        } else {
          if (!invoice.jobId) {
            issues.push('Invoice must have a job');
          }
          if (invoice.total < 0) {
            issues.push('Invoice total cannot be negative');
          }
        }
        break;
      }

      case 'part': {
        const part = await prisma.part.findUnique({
          where: { id: entityId },
        });

        if (!part) {
          issues.push('Part not found');
        } else {
          if (!part.name || part.name.trim() === '') {
            issues.push('Part name is required');
          }
          if (!part.category || part.category.trim() === '') {
            issues.push('Part category is required');
          }
        }
        break;
      }

      case 'supplier': {
        const supplier = await prisma.supplier.findUnique({
          where: { id: entityId },
        });

        if (!supplier) {
          issues.push('Supplier not found');
        } else {
          if (!supplier.name || supplier.name.trim() === '') {
            issues.push('Supplier name is required');
          }
        }
        break;
      }

      case 'user': {
        const user = await prisma.user.findUnique({
          where: { id: entityId },
        });

        if (!user) {
          issues.push('User not found');
        } else {
          if (!user.email || !user.email.includes('@')) {
            issues.push('Valid email is required');
          }
          if (!user.name || user.name.trim() === '') {
            issues.push('User name is required');
          }
        }
        break;
      }
    }

    res.json({
      success: true,
      data: {
        entityType,
        entityId,
        valid: issues.length === 0,
        issues,
      },
    });
  } catch (error: any) {
    routeLogger.error('Error validating entity', error);
    throw error;
  }
}));

/**
 * POST /api/data-validation/validate-relationships
 * Validate foreign key relationships
 */
validationRouter.post('/validate-relationships', asyncHandler(async (req, res: Response) => {
  const { entityType, entityId } = req.body;

  if (!entityType || !entityId) {
    throw new ValidationError('entityType and entityId are required');
  }

  routeLogger.debug('Validating relationships', { entityType, entityId });

  const issues: string[] = [];

  try {
    switch (entityType.toLowerCase()) {
      case 'job': {
        const job = await prisma.job.findUnique({
          where: { id: entityId },
          include: {
            customer: true,
            billingProfile: true,
            invoices: true,
            quotes: true,
          },
        });

        if (!job) {
          issues.push('Job not found');
        } else {
          if (job.customerId && !job.customer) {
            issues.push('Job references non-existent customer');
          }
          if (job.billingProfileId && !job.billingProfile) {
            issues.push('Job references non-existent billing profile');
          }
        }
        break;
      }

      case 'invoice': {
        const invoice = await prisma.invoice.findUnique({
          where: { id: entityId },
          include: { job: true, billingProfile: true },
        });

        if (!invoice) {
          issues.push('Invoice not found');
        } else {
          if (invoice.jobId && !invoice.job) {
            issues.push('Invoice references non-existent job');
          }
          if (invoice.billingProfileId && !invoice.billingProfile) {
            issues.push('Invoice references non-existent billing profile');
          }
        }
        break;
      }

      case 'quote': {
        const quote = await prisma.quote.findUnique({
          where: { id: entityId },
          include: { job: true, billingProfile: true },
        });

        if (!quote) {
          issues.push('Quote not found');
        } else {
          if (quote.jobId && !quote.job) {
            issues.push('Quote references non-existent job');
          }
          if (quote.billingProfileId && !quote.billingProfile) {
            issues.push('Quote references non-existent billing profile');
          }
        }
        break;
      }
    }

    res.json({
      success: true,
      data: {
        entityType,
        entityId,
        valid: issues.length === 0,
        issues,
      },
    });
  } catch (error: any) {
    routeLogger.error('Error validating relationships', error);
    throw error;
  }
}));

/**
 * GET /api/data-validation/integrity-check
 * Run full database integrity check
 */
validationRouter.get('/integrity-check', asyncHandler(async (req, res: Response) => {
  routeLogger.debug('Running integrity check');

  const issues: Array<{ type: string; entity: string; id: string; issue: string }> = [];

  try {
    // Check for orphaned jobs (jobs without customers)
    const orphanedJobs = await prisma.job.findMany({
      where: {
        customer: null,
      },
      select: { id: true, jobNumber: true },
    });

    orphanedJobs.forEach((job: any) => {
      issues.push({
        type: 'orphaned',
        entity: 'job',
        id: job.id,
        issue: `Job ${job.jobNumber || job.id} has no customer`,
      });
    });

    // Check for orphaned invoices (invoices without jobs)
    const orphanedInvoices = await prisma.invoice.findMany({
      where: {
        job: null,
      },
      select: { id: true, invoiceNumber: true },
    });

    orphanedInvoices.forEach((invoice: any) => {
      issues.push({
        type: 'orphaned',
        entity: 'invoice',
        id: invoice.id,
        issue: `Invoice ${invoice.invoiceNumber} has no job`,
      });
    });

    // Check for orphaned quotes (quotes without jobs)
    const orphanedQuotes = await prisma.quote.findMany({
      where: {
        job: null,
      },
      select: { id: true, quoteNumber: true },
    });

    orphanedQuotes.forEach((quote: any) => {
      issues.push({
        type: 'orphaned',
        entity: 'quote',
        id: quote.id,
        issue: `Quote ${quote.quoteNumber} has no job`,
      });
    });

    res.json({
      success: true,
      data: {
        valid: issues.length === 0,
        issues,
        summary: {
          total: issues.length,
          byType: issues.reduce((acc, issue) => {
            acc[issue.type] = (acc[issue.type] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
          byEntity: issues.reduce((acc, issue) => {
            acc[issue.entity] = (acc[issue.entity] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
        },
      },
    });
  } catch (error: any) {
    routeLogger.error('Error running integrity check', error);
    throw error;
  }
}));

export default validationRouter;

