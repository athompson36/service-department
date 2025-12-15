/**
 * SMS Service
 * Handles SMS sending via Twilio
 */

import { env } from '../config/env';

let twilioClient: any = null;

/**
 * Initialize SMS service with Twilio
 */
export function initializeSMSService(
  accountSid: string,
  authToken: string,
  fromNumber?: string
): void {
  if (!accountSid || !authToken) {
    console.warn('Twilio credentials not provided. SMS features disabled.');
    return;
  }

  try {
    // Dynamically import twilio to avoid requiring it if not configured
    const twilio = require('twilio');
    twilioClient = twilio(accountSid, authToken);
  } catch (error) {
    console.warn('Twilio package not installed. SMS features disabled.');
  }
}

// Auto-initialize if env vars are set
if (env.twilioAccountSid && env.twilioAuthToken) {
  initializeSMSService(env.twilioAccountSid, env.twilioAuthToken, env.twilioFromNumber);
}

/**
 * Check if SMS service is configured
 */
export function isSMSServiceConfigured(): boolean {
  return twilioClient !== null;
}

/**
 * Send SMS message
 */
export async function sendSMS(
  to: string,
  message: string,
  fromNumber?: string
): Promise<{
  success: boolean;
  messageSid?: string;
  error?: string;
}> {
  if (!twilioClient) {
    throw new Error('SMS service is not configured. Twilio credentials required.');
  }

  try {
    // Use provided fromNumber or default from env
    const from = fromNumber || env.twilioFromNumber || undefined;

    if (!from) {
      throw new Error('Twilio from number is required. Set TWILIO_FROM_NUMBER environment variable.');
    }

    const result = await twilioClient.messages.create({
      body: message,
      to: to,
      from: from,
    });

    return {
      success: true,
      messageSid: result.sid,
    };
  } catch (error: any) {
    console.error('Error sending SMS:', error);
    return {
      success: false,
      error: error.message || 'Failed to send SMS',
    };
  }
}

