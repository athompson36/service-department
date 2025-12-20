/**
 * SMS Template Service
 * Handles SMS templates, delivery tracking, and opt-out management
 */

import * as smsService from './smsService';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { callServiceWithDegradation } from '../utils/gracefulDegradation';

const log = logger.withContext('SMSTemplate');

export interface SMSTemplate {
  id?: string;
  name: string;
  type: 'notification' | 'reminder' | 'alert' | 'custom';
  message: string;
  variables?: string[]; // Available variables like {{customerName}}, {{jobNumber}}
  isActive: boolean;
}

export interface DeliveryStatus {
  messageId: string;
  status: 'queued' | 'sent' | 'delivered' | 'failed' | 'undelivered';
  deliveredAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  cost?: number;
}

/**
 * Create SMS template
 */
export async function createSMSTemplate(
  template: Omit<SMSTemplate, 'id'>
): Promise<SMSTemplate> {
  log.info('Creating SMS template', { name: template.name });

  // Store template in database
  // For now, return the template (would need SMS template table in Prisma schema)
  return {
    id: `template_${Date.now()}`,
    ...template,
  };
}

/**
 * Get SMS template
 */
export async function getSMSTemplate(
  templateId: string
): Promise<SMSTemplate | null> {
  // Retrieve from database
  // Placeholder implementation
  return null;
}

/**
 * Render SMS template with variables
 */
export function renderSMSTemplate(
  template: SMSTemplate,
  variables: Record<string, string>
): string {
  let message = template.message;

  // Replace variables
  for (const [key, value] of Object.entries(variables)) {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    message = message.replace(regex, value);
  }

  return message;
}

/**
 * Send SMS using template
 */
export async function sendSMSWithTemplate(
  templateId: string,
  to: string,
  variables: Record<string, string>
): Promise<{
  success: boolean;
  messageId?: string;
  error?: string;
}> {
  log.info('Sending SMS with template', { templateId, to });

  try {
    const template = await getSMSTemplate(templateId);
    if (!template) {
      return {
        success: false,
        error: 'Template not found',
      };
    }

    const message = renderSMSTemplate(template, variables);

    const result = await callServiceWithDegradation(
      async () => {
        // Note: smsService.sendSMS should return { messageId: string }
        const sendResult = await smsService.sendSMS(to, message);
        return {
          messageId: sendResult.messageSid || `msg_${Date.now()}`,
        };
      },
      {
        serviceName: 'SMS',
        operation: 'Template Send',
        retryOptions: { maxAttempts: 2 },
      }
    );

    return {
      success: true,
      messageId: result.messageId,
    };
  } catch (error: any) {
    log.error('Failed to send SMS with template', error instanceof Error ? error : new Error(String(error)));
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Track SMS delivery status
 */
export async function trackSMSDelivery(
  messageId: string,
  status: DeliveryStatus['status'],
  details?: {
    deliveredAt?: Date;
    failedAt?: Date;
    failureReason?: string;
    cost?: number;
  }
): Promise<void> {
  log.debug('Tracking SMS delivery', { messageId, status });

  try {
    // Update delivery status in database
    // This would typically be called from a webhook
    // Placeholder - would need SMS delivery tracking table
    log.info('SMS delivery tracked', {
      messageId,
      status,
      ...details,
    });
  } catch (error: any) {
    log.error('Failed to track SMS delivery', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Get SMS delivery status
 */
export async function getSMSDeliveryStatus(
  messageId: string
): Promise<DeliveryStatus | null> {
  try {
    // Retrieve from database
    // Placeholder implementation
    return null;
  } catch (error: any) {
    log.error('Failed to get SMS delivery status', error instanceof Error ? error : new Error(String(error)));
    return null;
  }
}

/**
 * Handle SMS opt-out
 */
export async function handleSMSOptOut(
  phoneNumber: string,
  reason?: string
): Promise<void> {
  log.info('Processing SMS opt-out', { phoneNumber, reason });

  try {
    // Add to opt-out list
    // This would typically be stored in a database table
    // For now, just log it
    log.warn('SMS opt-out processed', { phoneNumber, reason });

    // Update customer preferences if customer exists
    const customer = await prisma.customer.findFirst({
      where: {
        phone: phoneNumber,
      },
    });

    if (customer) {
      // Update customer SMS preferences
      // Would need SMS preferences field in Customer model
      log.debug('Customer found for opt-out', { customerId: customer.id });
    }
  } catch (error: any) {
    log.error('Failed to handle SMS opt-out', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Check if phone number is opted out
 */
export async function isOptedOut(phoneNumber: string): Promise<boolean> {
  try {
    // Check opt-out list
    // Placeholder implementation
    return false;
  } catch (error: any) {
    log.error('Failed to check opt-out status', error instanceof Error ? error : new Error(String(error)));
    return false;
  }
}

