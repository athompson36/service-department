/**
 * Email Service
 * 
 * Handles email sending via SendGrid or AWS SES
 */

import sgMail from '@sendgrid/mail';
import nodemailer from 'nodemailer';
import prisma from '../lib/prisma';
import { env } from '../config/env';

// Initialize email service based on configuration
let emailProvider: 'sendgrid' | 'ses' | 'smtp' | null = null;
let transporter: any = null;

/**
 * Initialize email service
 */
export function initializeEmailService(
  provider: 'sendgrid' | 'ses' | 'smtp',
  config: {
    sendgridApiKey?: string;
    sesRegion?: string;
    sesAccessKeyId?: string;
    sesSecretAccessKey?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpUser?: string;
    smtpPassword?: string;
  }
): void {
  emailProvider = provider;

  if (provider === 'sendgrid' && config.sendgridApiKey) {
    sgMail.setApiKey(config.sendgridApiKey);
  } else if (provider === 'ses') {
    // AWS SES via nodemailer (using SMTP)
    transporter = nodemailer.createTransport({
      host: `email-smtp.${config.sesRegion || 'us-east-1'}.amazonaws.com`,
      port: 587,
      secure: false,
      auth: {
        user: config.sesAccessKeyId || '',
        pass: config.sesSecretAccessKey || '',
      },
    });
  } else if (provider === 'smtp') {
    transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort || 587,
      secure: config.smtpPort === 465,
      auth: {
        user: config.smtpUser,
        pass: config.smtpPassword,
      },
    });
  }
}

/**
 * Check if email service is configured
 */
export function isEmailServiceConfigured(): boolean {
  return emailProvider !== null;
}

/**
 * Send email via configured provider
 */
export async function sendEmail(
  emailId: string,
  options: {
    skipApproval?: boolean;
  } = {}
): Promise<{
  success: boolean;
  externalId?: string;
  error?: string;
}> {
  const email = await prisma.email.findUnique({
    where: { id: emailId },
  });

  if (!email) {
    throw new Error('Email not found');
  }

  // Check approval if required
  if (email.requiresApproval && !options.skipApproval) {
    if (email.status !== 'approved') {
      throw new Error('Email requires approval before sending');
    }
  }

  try {
    let result: any;

    if (emailProvider === 'sendgrid') {
      const msg: any = {
        to: email.to,
        from: email.fromName ? { email: email.from, name: email.fromName } : email.from,
        subject: email.subject,
      };

      if (email.bodyText) {
        msg.text = email.bodyText;
      }
      if (email.bodyHtml) {
        msg.html = email.bodyHtml;
      }

      if (email.attachmentsJson) {
        const attachments = Array.isArray(email.attachmentsJson)
          ? email.attachmentsJson
          : JSON.parse(email.attachmentsJson as string);
        msg.attachments = attachments.map((att: any) => ({
          content: att.content,
          filename: att.filename,
          type: att.contentType,
          disposition: 'attachment',
        }));
      }

      const response = await sgMail.send(msg);
      result = {
        success: true,
        externalId: response[0]?.headers['x-message-id'] || undefined,
      };
    } else if (emailProvider === 'ses' || emailProvider === 'smtp') {
      const mailOptions = {
        from: email.fromName ? `${email.fromName} <${email.from}>` : email.from,
        to: email.toName ? `${email.toName} <${email.to}>` : email.to,
        subject: email.subject,
        text: email.bodyText || undefined,
        html: email.bodyHtml || undefined,
        attachments: email.attachmentsJson
          ? (Array.isArray(email.attachmentsJson)
              ? email.attachmentsJson
              : JSON.parse(email.attachmentsJson as string))
          : undefined,
      };

      const info = await transporter.sendMail(mailOptions);
      result = {
        success: true,
        externalId: info.messageId,
      };
    } else {
      throw new Error('Email service not configured');
    }

    // Update email record
    await prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'sent',
        sentAt: new Date(),
        externalId: result.externalId,
      },
    });

    return result;
  } catch (error: any) {
    console.error('Error sending email:', error);

    // Update email record with error
    await prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'failed',
        errorMessage: error.message || 'Failed to send email',
      },
    });

    return {
      success: false,
      error: error.message || 'Failed to send email',
    };
  }
}

/**
 * Create email record (draft)
 */
export async function createEmailDraft(data: {
  to: string;
  toName?: string;
  from: string;
  fromName?: string;
  subject: string;
  bodyHtml?: string;
  bodyText?: string;
  templateType?: string;
  templateDataJson?: any;
  requiresApproval?: boolean;
  relatedQuoteId?: string;
  relatedInvoiceId?: string;
  relatedJobId?: string;
  attachmentsJson?: any;
}): Promise<any> {
  return prisma.email.create({
    data: {
      to: data.to,
      toName: data.toName || null,
      from: data.from,
      fromName: data.fromName || null,
      subject: data.subject,
      bodyHtml: data.bodyHtml || null,
      bodyText: data.bodyText || null,
      templateType: data.templateType || null,
      templateDataJson: data.templateDataJson || null,
      requiresApproval: data.requiresApproval !== false,
      relatedQuoteId: data.relatedQuoteId || null,
      relatedInvoiceId: data.relatedInvoiceId || null,
      relatedJobId: data.relatedJobId || null,
      attachmentsJson: data.attachmentsJson || null,
      status: 'draft',
    },
  });
}

/**
 * Approve email for sending
 */
export async function approveEmail(
  emailId: string,
  approvedBy: string
): Promise<any> {
  const email = await prisma.email.findUnique({
    where: { id: emailId },
  });

  if (!email) {
    throw new Error('Email not found');
  }

  if (email.status === 'sent') {
    throw new Error('Email has already been sent');
  }

  return prisma.email.update({
    where: { id: emailId },
    data: {
      status: 'approved',
      approvedBy,
      approvedAt: new Date(),
    },
  });
}

