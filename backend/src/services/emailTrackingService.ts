/**
 * Email Tracking Service
 * Handles email tracking, inbound email processing, and attachments
 */

import * as emailService from './emailService';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { callServiceWithDegradation } from '../utils/gracefulDegradation';

const log = logger.withContext('EmailTracking');

export interface EmailTracking {
  emailId: string;
  opened: boolean;
  openedAt?: Date;
  clicked: boolean;
  clickedAt?: Date;
  clickedLinks?: string[];
  bounced: boolean;
  bouncedAt?: Date;
  bounceReason?: string;
}

/**
 * Track email open
 */
export async function trackEmailOpen(
  emailId: string,
  trackingPixelId: string
): Promise<void> {
  log.debug('Email opened', { emailId, trackingPixelId });

  try {
    await prisma.email.update({
      where: { id: emailId },
      data: {
        openedAt: new Date(),
        status: 'opened',
      },
    });
  } catch (error: any) {
    log.error('Failed to track email open', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Track email click
 */
export async function trackEmailClick(
  emailId: string,
  linkUrl: string
): Promise<void> {
  log.debug('Email link clicked', { emailId, linkUrl });

  try {
    const email = await prisma.email.findUnique({
      where: { id: emailId },
    });

    if (!email) {
      log.warn('Email not found for click tracking', { emailId });
      return;
    }

    // Update clicked links (stored as JSON)
    const clickedLinks = (email.clickedLinks as string[]) || [];
    if (!clickedLinks.includes(linkUrl)) {
      clickedLinks.push(linkUrl);
    }

    await prisma.email.update({
      where: { id: emailId },
      data: {
        clickedAt: new Date(),
        clickedLinks: clickedLinks,
        status: email.status === 'sent' ? 'clicked' : email.status,
      },
    });
  } catch (error: any) {
    log.error('Failed to track email click', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Track email bounce
 */
export async function trackEmailBounce(
  emailId: string,
  bounceReason: string
): Promise<void> {
  log.warn('Email bounced', { emailId, bounceReason });

  try {
    await prisma.email.update({
      where: { id: emailId },
      data: {
        bouncedAt: new Date(),
        bounceReason,
        status: 'bounced',
      },
    });
  } catch (error: any) {
    log.error('Failed to track email bounce', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Get email tracking data
 */
export async function getEmailTracking(emailId: string): Promise<EmailTracking | null> {
  try {
    const email = await prisma.email.findUnique({
      where: { id: emailId },
      select: {
        id: true,
        openedAt: true,
        clickedAt: true,
        clickedLinks: true,
        bouncedAt: true,
        bounceReason: true,
      },
    });

    if (!email) {
      return null;
    }

    return {
      emailId: email.id,
      opened: !!email.openedAt,
      openedAt: email.openedAt || undefined,
      clicked: !!email.clickedAt,
      clickedAt: email.clickedAt || undefined,
      clickedLinks: (email.clickedLinks as string[]) || [],
      bounced: !!email.bouncedAt,
      bouncedAt: email.bouncedAt || undefined,
      bounceReason: email.bounceReason || undefined,
    };
  } catch (error: any) {
    log.error('Failed to get email tracking', error instanceof Error ? error : new Error(String(error)));
    return null;
  }
}

/**
 * Process inbound email (webhook handler)
 */
export async function processInboundEmail(
  from: string,
  to: string,
  subject: string,
  body: string,
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>
): Promise<{
  success: boolean;
  emailId?: string;
  error?: string;
}> {
  log.info('Processing inbound email', { from, to, subject });

  try {
    // Create email record
    const email = await prisma.email.create({
      data: {
        to: to,
        from: from,
        subject: subject,
        body: body,
        status: 'received',
        receivedAt: new Date(),
      },
    });

    // Process attachments if any
    if (attachments && attachments.length > 0) {
      for (const attachment of attachments) {
        // Save attachment to storage
        // This would typically save to S3 or local storage
        log.debug('Processing attachment', {
          emailId: email.id,
          filename: attachment.filename,
          size: attachment.content.length,
        });

        // TODO: Save attachment and create file record
      }
    }

    // Try to match email to existing job/customer
    // This could use AI to parse the email content
    const customer = await prisma.customer.findFirst({
      where: {
        primaryEmail: from,
      },
    });

    if (customer) {
      log.debug('Matched inbound email to customer', {
        emailId: email.id,
        customerId: customer.id,
      });
    }

    return {
      success: true,
      emailId: email.id,
    };
  } catch (error: any) {
    log.error('Failed to process inbound email', error instanceof Error ? error : new Error(String(error)));
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Extract attachments from email
 */
export async function extractEmailAttachments(
  emailId: string
): Promise<Array<{
  filename: string;
  url: string;
  size: number;
  contentType: string;
}>> {
  try {
    const email = await prisma.email.findUnique({
      where: { id: emailId },
    });

    if (!email) {
      return [];
    }

    // Parse attachments from email body or stored separately
    // This is a placeholder - actual implementation would parse email MIME
    const attachments: Array<{
      filename: string;
      url: string;
      size: number;
      contentType: string;
    }> = [];

    // TODO: Parse email attachments from stored email data

    return attachments;
  } catch (error: any) {
    log.error('Failed to extract attachments', error instanceof Error ? error : new Error(String(error)));
    return [];
  }
}

