/**
 * Customer Portal Service
 * Provides customer-facing endpoints for viewing jobs, invoices, quotes, and account information
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { getCustomerSatisfactionSummary } from './customerSatisfactionService';

const portalLogger = logger.withContext('CustomerPortalService');

export interface CustomerPortalDashboard {
  customerId: string;
  customerName: string;
  account: {
    name: string;
    phone?: string;
    email?: string;
    billingProfiles: Array<{
      id: string;
      label: string;
      billingName: string;
      address: string;
      isDefault: boolean;
    }>;
  };
  overview: {
    totalJobs: number;
    activeJobs: number;
    completedJobs: number;
    totalInvoices: number;
    paidInvoices: number;
    outstandingBalance: number;
    averageSatisfaction?: number;
  };
  recent: {
    jobs: Array<{
      id: string;
      jobNumber?: string;
      status: string;
      scheduledFor?: Date;
      createdAt: Date;
      address: string;
    }>;
    invoices: Array<{
      id: string;
      invoiceNumber?: string;
      status: string;
      total: number;
      paidAmount: number;
      dueDate?: Date;
      createdAt: Date;
    }>;
    quotes: Array<{
      id: string;
      quoteNumber?: string;
      status: string;
      total: number;
      expiresAt?: Date;
      createdAt: Date;
    }>;
  };
  upcoming: {
    scheduledJobs: Array<{
      id: string;
      jobNumber?: string;
      scheduledFor: Date;
      scheduledDuration: number;
      address: string;
    }>;
  };
  payments: {
    totalPaid: number;
    lastPayment?: {
      date: Date;
      amount: number;
      invoiceNumber?: string;
    };
    upcomingPayments: Array<{
      invoiceId: string;
      invoiceNumber?: string;
      amount: number;
      dueDate: Date;
    }>;
  };
}

/**
 * Get customer portal dashboard
 */
export async function getCustomerDashboard(
  customerId: string
): Promise<CustomerPortalDashboard> {
  portalLogger.debug('Getting customer dashboard', { customerId });

  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: {
      billingProfiles: {
        orderBy: {
          isDefault: 'desc',
        },
      },
      jobs: {
        include: {
          invoices: true,
          quotes: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      },
    },
  });

  if (!customer) {
    throw new Error(`Customer ${customerId} not found`);
  }

  // Calculate overview statistics
  const totalJobs = customer.jobs.length;
  const activeJobs = customer.jobs.filter((j: any) => 
    ['scheduled', 'working', 'estimating'].includes(j.status)
  ).length;
  const completedJobs = customer.jobs.filter((j: any) => 
    ['complete', 'invoiced', 'paid'].includes(j.status)
  ).length;

  const allInvoices = customer.jobs.flatMap((j: any) => j.invoices);
  const totalInvoices = allInvoices.length;
  const paidInvoices = allInvoices.filter((inv: any) => inv.status === 'paid').length;
  const outstandingBalance = allInvoices
    .filter((inv: any) => inv.status !== 'paid')
    .reduce((sum: any, inv: any) => {
      const total = Number(inv.total);
      const paid = Number(inv.paidAmount || 0);
      return sum + (total - paid);
    }, 0);

  // Get satisfaction rating
  const satisfaction = await getCustomerSatisfactionSummary(customerId);
  const averageSatisfaction = satisfaction?.averageRating;

  // Get recent items (last 10)
  const recentJobs = customer.jobs.slice(0, 10).map((job: any) => ({
    id: job.id,
    jobNumber: job.jobNumber || undefined,
    status: job.status,
    scheduledFor: job.scheduledFor || undefined,
    createdAt: job.createdAt,
    address: `${job.jobSiteAddressLine1}, ${job.city}, ${job.state}`,
  }));

  const recentInvoices = allInvoices
    .sort((a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 10)
    .map((inv: any) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber || undefined,
      status: inv.status,
      total: Number(inv.total),
      paidAmount: Number(inv.paidAmount || 0),
      dueDate: inv.dueDate || undefined,
      createdAt: inv.createdAt,
    }));

  const allQuotes = customer.jobs.flatMap((j: any) => j.quotes);
  const recentQuotes = allQuotes
    .sort((a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 10)
    .map((quote: any) => ({
      id: quote.id,
      quoteNumber: quote.quoteNumber || undefined,
      status: quote.status,
      total: Number(quote.total),
      expiresAt: quote.expiresAt || undefined,
      createdAt: quote.createdAt,
    }));

  // Get upcoming scheduled jobs
  const today = new Date();
  const upcomingScheduledJobs = customer.jobs
    .filter((job: any) => 
      job.scheduledFor && 
      job.scheduledFor >= today &&
      ['scheduled', 'working'].includes(job.status)
    )
    .sort((a: any, b: any) => (a.scheduledFor?.getTime() || 0) - (b.scheduledFor?.getTime() || 0))
    .slice(0, 10)
    .map((job: any) => ({
      id: job.id,
      jobNumber: job.jobNumber || undefined,
      scheduledFor: job.scheduledFor!,
      scheduledDuration: job.scheduledDuration || 120,
      address: `${job.jobSiteAddressLine1}, ${job.city}, ${job.state}`,
    }));

  // Get payment information
  const paidInvoicesList = allInvoices.filter((inv: any) => inv.status === 'paid');
  const totalPaid = paidInvoicesList.reduce((sum: any, inv: any) => sum + Number(inv.paidAmount || inv.total), 0);
  
  const lastPayment = paidInvoicesList
    .sort((a: any, b: any) => (b.paidAt?.getTime() || 0) - (a.paidAt?.getTime() || 0))[0];

  const upcomingPayments = allInvoices
    .filter((inv: any) => 
      inv.status !== 'paid' && 
      inv.dueDate && 
      inv.dueDate >= today
    )
    .sort((a: any, b: any) => (a.dueDate?.getTime() || 0) - (b.dueDate?.getTime() || 0))
    .slice(0, 10)
    .map((inv: any) => ({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber || undefined,
      amount: Number(inv.total) - Number(inv.paidAmount || 0),
      dueDate: inv.dueDate!,
    }));

  const dashboard: CustomerPortalDashboard = {
    customerId,
    customerName: customer.name,
    account: {
      name: customer.name,
      phone: customer.phone || undefined,
      email: customer.primaryEmail || undefined,
      billingProfiles: customer.billingProfiles.map((profile: any) => ({
        id: profile.id,
        label: profile.label || 'Default',
        billingName: profile.billingName,
        address: `${profile.billingAddressLine1}${profile.billingAddressLine2 ? `, ${profile.billingAddressLine2}` : ''}, ${profile.city}, ${profile.state} ${profile.postalCode}`,
        isDefault: profile.isDefault,
      })),
    },
    overview: {
      totalJobs,
      activeJobs,
      completedJobs,
      totalInvoices,
      paidInvoices,
      outstandingBalance,
      averageSatisfaction,
    },
    recent: {
      jobs: recentJobs,
      invoices: recentInvoices,
      quotes: recentQuotes,
    },
    upcoming: {
      scheduledJobs: upcomingScheduledJobs,
    },
    payments: {
      totalPaid,
      lastPayment: lastPayment
        ? {
            date: lastPayment.paidAt || lastPayment.createdAt,
            amount: Number(lastPayment.paidAmount || lastPayment.total),
            invoiceNumber: lastPayment.invoiceNumber || undefined,
          }
        : undefined,
      upcomingPayments,
    },
  };

  portalLogger.info('Customer dashboard generated', {
    customerId,
    totalJobs,
    outstandingBalance,
  });

  return dashboard;
}

/**
 * Get customer's jobs
 */
export async function getCustomerJobs(
  customerId: string,
  options?: {
    status?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }
) {
  portalLogger.debug('Getting customer jobs', { customerId, options });

  const where: any = {
    customerId,
  };

  if (options?.status) {
    where.status = options.status;
  }

  if (options?.startDate || options?.endDate) {
    where.createdAt = {};
    if (options.startDate) {
      where.createdAt.gte = options.startDate;
    }
    if (options.endDate) {
      where.createdAt.lte = options.endDate;
    }
  }

  const jobs = await prisma.job.findMany({
    where,
    include: {
      customer: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: options?.limit || 50,
  });

  return jobs.map((job: any) => ({
    id: job.id,
    jobNumber: job.jobNumber || undefined,
    status: job.status,
    scheduledFor: job.scheduledFor || undefined,
    scheduledDuration: job.scheduledDuration || undefined,
    address: `${job.jobSiteAddressLine1}${job.jobSiteAddressLine2 ? `, ${job.jobSiteAddressLine2}` : ''}, ${job.city}, ${job.state} ${job.postalCode}`,
    customerName: job.customer.name,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  }));
}

/**
 * Get customer's invoices
 */
export async function getCustomerInvoices(
  customerId: string,
  options?: {
    status?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }
) {
  portalLogger.debug('Getting customer invoices', { customerId, options });

  const where: any = {
    job: {
      customerId,
    },
  };

  if (options?.status) {
    where.status = options.status;
  }

  if (options?.startDate || options?.endDate) {
    where.createdAt = {};
    if (options.startDate) {
      where.createdAt.gte = options.startDate;
    }
    if (options.endDate) {
      where.createdAt.lte = options.endDate;
    }
  }

  const invoices = await prisma.invoice.findMany({
    where,
    include: {
      job: {
        include: {
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: options?.limit || 50,
  });

  return invoices.map((inv: any) => ({
    id: inv.id,
    invoiceNumber: inv.invoiceNumber || undefined,
    jobId: inv.jobId,
    jobNumber: inv.job.jobNumber || undefined,
    status: inv.status,
    total: Number(inv.total),
    paidAmount: Number(inv.paidAmount || 0),
    remainingBalance: Number(inv.total) - Number(inv.paidAmount || 0),
    dueDate: inv.dueDate || undefined,
    paidAt: inv.paidAt || undefined,
    createdAt: inv.createdAt,
    customerName: inv.job.customer.name,
  }));
}

/**
 * Get customer's quotes
 */
export async function getCustomerQuotes(
  customerId: string,
  options?: {
    status?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }
) {
  portalLogger.debug('Getting customer quotes', { customerId, options });

  const where: any = {
    job: {
      customerId,
    },
  };

  if (options?.status) {
    where.status = options.status;
  }

  if (options?.startDate || options?.endDate) {
    where.createdAt = {};
    if (options.startDate) {
      where.createdAt.gte = options.startDate;
    }
    if (options.endDate) {
      where.createdAt.lte = options.endDate;
    }
  }

  const quotes = await prisma.quote.findMany({
    where,
    include: {
      job: {
        include: {
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: options?.limit || 50,
  });

  return quotes.map((quote: any) => ({
    id: quote.id,
    quoteNumber: quote.quoteNumber || undefined,
    jobId: quote.jobId,
    jobNumber: quote.job.jobNumber || undefined,
    status: quote.status,
    total: Number(quote.total),
    expiresAt: quote.expiresAt || undefined,
    createdAt: quote.createdAt,
    customerName: quote.job.customer.name,
  }));
}

/**
 * Get customer's payment history
 */
export async function getCustomerPaymentHistory(
  customerId: string,
  options?: {
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }
) {
  portalLogger.debug('Getting customer payment history', { customerId, options });

  const invoices = await getCustomerInvoices(customerId, {
    status: 'paid',
    ...options,
  });

  return invoices
    .filter((inv: any) => inv.paidAt)
    .map((inv: any) => ({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      jobId: inv.jobId,
      jobNumber: inv.jobNumber,
      amount: inv.paidAmount,
      paidAt: inv.paidAt!,
      customerName: inv.customerName,
    }))
    .sort((a: any, b: any) => b.paidAt.getTime() - a.paidAt.getTime());
}

