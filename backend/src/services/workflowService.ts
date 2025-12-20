/**
 * Workflow Automation Service
 * Handles automated workflows for quotes, invoices, payments, compliance, and jobs
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { sendEmail } from './emailService';
import { sendSMS } from './smsService';
import { notificationService } from './notificationService';
import { publishWebhookEvent } from './webhookService';

const workflowLogger = logger.withContext('WorkflowService');

export interface WorkflowRule {
  id: string;
  name: string;
  trigger: 'quote_approved' | 'invoice_generated' | 'payment_due' | 'compliance_expiring' | 'job_completed' | 'job_status_changed';
  conditions?: Record<string, any>;
  actions: WorkflowAction[];
  enabled: boolean;
}

export interface WorkflowAction {
  type: 'send_email' | 'send_sms' | 'send_push' | 'create_task' | 'update_status' | 'generate_document';
  config: Record<string, any>;
}

/**
 * Check and execute workflows for quote approval
 */
export async function handleQuoteApproved(quoteId: string): Promise<void> {
  workflowLogger.debug('Handling quote approved workflow', { quoteId });

  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: { job: { include: { customer: true } } },
  });

  if (!quote || !quote.job) {
    workflowLogger.warn('Quote or job not found', { quoteId });
    return;
  }

  // Automated workflow: Schedule job when quote is approved
  if (quote.status === 'approved' && quote.job.status === 'pending') {
    try {
      // Update job status to scheduled (or create schedule entry)
      await prisma.job.update({
        where: { id: quote.job.id },
        data: {
          status: 'scheduled',
        },
      });

      workflowLogger.info('Job automatically scheduled after quote approval', {
        quoteId,
        jobId: quote.job.id,
      });

      // Publish webhook event
      await publishWebhookEvent('quote.approved', {
        quoteId: quote.id,
        quoteNumber: quote.quoteNumber,
        jobId: quote.job.id,
        customerId: quote.job.customerId,
        total: quote.total,
      }, 'workflow.quote_approved');

      // Send notification to customer
      await sendQuoteApprovalNotification(quote);
    } catch (error) {
      workflowLogger.error('Error in quote approval workflow', error instanceof Error ? error : new Error(String(error)));
    }
  }
}

/**
 * Send quote approval notification
 */
async function sendQuoteApprovalNotification(quote: any): Promise<void> {
  if (!quote.job?.customer) return;

  const customer = quote.job.customer;
  const message = `Your quote for ${quote.job.jobNumber || 'job'} has been approved. Total: $${quote.total.toFixed(2)}. We'll contact you to schedule.`;

  // Send email if available
  if (customer.primaryEmail) {
    try {
      // Create email record
      const email = await prisma.email.create({
        data: {
          to: customer.primaryEmail,
          from: process.env.EMAIL_FROM || 'noreply@servicedepartment.com',
          subject: `Quote Approved - ${quote.job.jobNumber || 'Job'}`,
          bodyText: message,
          status: 'draft',
          requiresApproval: false,
        },
      });

      await sendEmail(email.id, { skipApproval: true });
    } catch (error) {
      workflowLogger.error('Error sending quote approval email', error instanceof Error ? error : new Error(String(error)));
    }
  }

  // Send SMS if phone available
  if (customer.phone) {
    try {
      await sendSMS(customer.phone, message);
    } catch (error) {
      workflowLogger.error('Error sending quote approval SMS', error instanceof Error ? error : new Error(String(error)));
    }
  }
}

/**
 * Handle invoice generation automation
 */
export async function handleInvoiceGenerated(invoiceId: string): Promise<void> {
  workflowLogger.debug('Handling invoice generated workflow', { invoiceId });

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { job: { include: { customer: true } } },
  });

  // Publish webhook event
  try {
    if (invoice) {
      await publishWebhookEvent('invoice.generated', {
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        jobId: invoice.jobId,
        customerId: invoice.job?.customerId,
        total: Number(invoice.total),
        status: invoice.status,
      }, 'workflow.invoice_generated');
    }
  } catch (error) {
    workflowLogger.error('Error publishing invoice.generated webhook', error instanceof Error ? error : new Error(String(error)));
  }

  if (!invoice) {
    workflowLogger.warn('Invoice not found', { invoiceId });
    return;
  }

  // Automated workflow: Send invoice to customer
  if (invoice.status === 'draft' && invoice.customer) {
    try {
      // Send invoice notification
      await sendInvoiceNotification(invoice);
    } catch (error) {
      workflowLogger.error('Error in invoice generation workflow', error instanceof Error ? error : new Error(String(error)));
    }
  }
}

/**
 * Send invoice notification
 */
async function sendInvoiceNotification(invoice: any): Promise<void> {
  if (!invoice.customer) return;

  const customer = invoice.customer;
  const message = `Invoice ${invoice.invoiceNumber} for $${invoice.total.toFixed(2)} has been generated. Please review and pay.`;

  // Send email if available
  if (customer.primaryEmail) {
    try {
      const email = await prisma.email.create({
        data: {
          to: customer.primaryEmail,
          from: process.env.EMAIL_FROM || 'noreply@servicedepartment.com',
          subject: `Invoice ${invoice.invoiceNumber}`,
          bodyText: message,
          status: 'draft',
          requiresApproval: false,
        },
      });

      await sendEmail(email.id, { skipApproval: true });
    } catch (error) {
      workflowLogger.error('Error sending invoice email', error instanceof Error ? error : new Error(String(error)));
    }
  }

  // Send SMS if phone available
  if (customer.phone) {
    try {
      await sendSMS(customer.phone, message);
    } catch (error) {
      workflowLogger.error('Error sending invoice SMS', error instanceof Error ? error : new Error(String(error)));
    }
  }
}

/**
 * Handle payment reminder automation
 */
export async function handlePaymentReminders(): Promise<void> {
  workflowLogger.debug('Processing payment reminders');

  try {
    // Find invoices that are overdue or due soon
    const now = new Date();
    const dueSoonDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days from now

    const overdueInvoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['sent', 'partial'] },
        dueDate: { lt: now },
      },
      include: { customer: true },
    });

    const dueSoonInvoices = await prisma.invoice.findMany({
      where: {
        status: 'sent',
        dueDate: { gte: now, lte: dueSoonDate },
      },
      include: { customer: true },
    });

    // Send reminders for overdue invoices
    for (const invoice of overdueInvoices) {
      await sendPaymentReminder(invoice, 'overdue');
    }

    // Send reminders for due soon invoices
    for (const invoice of dueSoonInvoices) {
      await sendPaymentReminder(invoice, 'due_soon');
    }

    workflowLogger.info('Payment reminders processed', {
      overdue: overdueInvoices.length,
      dueSoon: dueSoonInvoices.length,
    });
  } catch (error) {
    workflowLogger.error('Error processing payment reminders', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Send payment reminder
 */
async function sendPaymentReminder(invoice: any, type: 'overdue' | 'due_soon'): Promise<void> {
  if (!invoice.customer) return;

  const customer = invoice.customer;
  const daysOverdue = type === 'overdue'
    ? Math.floor((Date.now() - invoice.dueDate.getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  const message = type === 'overdue'
    ? `Reminder: Invoice ${invoice.invoiceNumber} for $${invoice.total.toFixed(2)} is ${daysOverdue} day(s) overdue. Please pay as soon as possible.`
    : `Reminder: Invoice ${invoice.invoiceNumber} for $${invoice.total.toFixed(2)} is due soon. Please pay by ${invoice.dueDate.toLocaleDateString()}.`;

  // Send email if available
  if (customer.primaryEmail) {
    try {
      const email = await prisma.email.create({
        data: {
          to: customer.primaryEmail,
          from: process.env.EMAIL_FROM || 'noreply@servicedepartment.com',
          subject: type === 'overdue' ? `Overdue Invoice ${invoice.invoiceNumber}` : `Payment Reminder - Invoice ${invoice.invoiceNumber}`,
          bodyText: message,
          status: 'draft',
          requiresApproval: false,
        },
      });

      await sendEmail(email.id, { skipApproval: true });
    } catch (error) {
      workflowLogger.error('Error sending payment reminder email', error instanceof Error ? error : new Error(String(error)));
    }
  }

  // Send SMS if phone available
  if (customer.phone) {
    try {
      await sendSMS(customer.phone, message);
    } catch (error) {
      workflowLogger.error('Error sending payment reminder SMS', error instanceof Error ? error : new Error(String(error)));
    }
  }
}

/**
 * Handle compliance reminder automation
 */
export async function handleComplianceReminders(): Promise<void> {
  workflowLogger.debug('Processing compliance reminders');

  try {
    // This is already handled by the mobile notificationService
    // But we can add backend reminders here too
    const now = new Date();
    const expiringSoonDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

    const expiringItems = await prisma.complianceItem.findMany({
      where: {
        expiresOn: { lte: expiringSoonDate, gte: now },
        status: { not: 'expired' },
      },
      include: { entity: true },
    });

    const expiredItems = await prisma.complianceItem.findMany({
      where: {
        expiresOn: { lt: now },
        status: { not: 'expired' },
      },
      include: { entity: true },
    });

    // Update expired items
    for (const item of expiredItems) {
      await prisma.complianceItem.update({
        where: { id: item.id },
        data: { status: 'expired' },
      });
    }

    workflowLogger.info('Compliance reminders processed', {
      expiringSoon: expiringItems.length,
      expired: expiredItems.length,
    });
  } catch (error) {
    workflowLogger.error('Error processing compliance reminders', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Handle job status automation
 */
export async function handleJobStatusChange(jobId: string, newStatus: string): Promise<void> {
  workflowLogger.debug('Handling job status change workflow', { jobId, newStatus });

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { customer: true, invoices: true },
  });

  if (!job) {
    workflowLogger.warn('Job not found', { jobId });
    return;
  }

  // Publish webhook event
  try {
    await publishWebhookEvent('job.status_changed', {
      jobId: job.id,
      jobNumber: job.jobNumber,
      customerId: job.customerId,
      oldStatus: job.status,
      newStatus,
    }, 'workflow.job_status_changed');
  } catch (error) {
    workflowLogger.error('Error publishing job.status_changed webhook', error instanceof Error ? error : new Error(String(error)));
  }

  // Automated workflow: Generate invoice when job is completed
  if (newStatus === 'completed' && job.status !== 'completed') {
    try {
      // Check if invoice already exists
      const existingInvoice = job.invoices.find((inv: any) => inv.status !== 'cancelled');
      
      if (!existingInvoice) {
        // Trigger invoice generation (would call invoiceService)
        workflowLogger.info('Job completed - invoice generation triggered', { jobId });
        // Note: Actual invoice generation would be handled by invoiceService
      }
    } catch (error) {
      workflowLogger.error('Error in job status change workflow', error instanceof Error ? error : new Error(String(error)));
    }
  }

  // Automated workflow: Notify customer of status change
  if (job.customer) {
    await sendJobStatusNotification(job, newStatus);
  }
}

/**
 * Send job status notification
 */
async function sendJobStatusNotification(job: any, newStatus: string): Promise<void> {
  if (!job.customer) return;

  const customer = job.customer;
  const statusMessages: Record<string, string> = {
    scheduled: `Your job ${job.jobNumber || ''} has been scheduled.`,
    in_progress: `Work has begun on your job ${job.jobNumber || ''}.`,
    completed: `Your job ${job.jobNumber || ''} has been completed.`,
    cancelled: `Your job ${job.jobNumber || ''} has been cancelled.`,
  };

  const message = statusMessages[newStatus] || `Your job ${job.jobNumber || ''} status has been updated to ${newStatus}.`;

  // Send email if available
  if (customer.primaryEmail) {
    try {
      const email = await prisma.email.create({
        data: {
          to: customer.primaryEmail,
          from: process.env.EMAIL_FROM || 'noreply@servicedepartment.com',
          subject: `Job Update - ${job.jobNumber || 'Job'}`,
          bodyText: message,
          status: 'draft',
          requiresApproval: false,
        },
      });

      await sendEmail(email.id, { skipApproval: true });
    } catch (error) {
      workflowLogger.error('Error sending job status email', error instanceof Error ? error : new Error(String(error)));
    }
  }

  // Send SMS if phone available
  if (customer.phone) {
    try {
      await sendSMS(customer.phone, message);
    } catch (error) {
      workflowLogger.error('Error sending job status SMS', error instanceof Error ? error : new Error(String(error)));
    }
  }
}

/**
 * Run all automated workflows (to be called by cron job)
 */
export async function runAutomatedWorkflows(): Promise<void> {
  workflowLogger.debug('Running automated workflows');

  try {
    // Payment reminders
    await handlePaymentReminders();

    // Compliance reminders
    await handleComplianceReminders();

    // Send inventory and license alerts
    try {
      const { sendLowStockAlerts } = await import('./inventoryAlertService');
      await sendLowStockAlerts();
    } catch (error) {
      workflowLogger.error('Error sending low stock alerts', error instanceof Error ? error : new Error(String(error)));
    }

    try {
      const { sendLicenseExpirationAlerts } = await import('./licenseAlertService');
      await sendLicenseExpirationAlerts();
    } catch (error) {
      workflowLogger.error('Error sending license expiration alerts', error instanceof Error ? error : new Error(String(error)));
    }

    // Send compliance alerts
    try {
      const { sendComplianceAlerts } = await import('./complianceAlertsService');
      await sendComplianceAlerts();
    } catch (error) {
      workflowLogger.error('Error sending compliance alerts', error instanceof Error ? error : new Error(String(error)));
    }

    workflowLogger.info('Automated workflows completed');
  } catch (error) {
    workflowLogger.error('Error running automated workflows', error instanceof Error ? error : new Error(String(error)));
  }
}

