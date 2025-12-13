import { randomUUID } from "crypto";

/**
 * Generate a unique intake link token
 * @returns string - Unique token for intake link
 */
export function generateIntakeToken(): string {
  return randomUUID();
}

/**
 * Generate intake link URL
 * @param baseUrl - Base URL of the application (e.g., https://app.service-department.com)
 * @param token - Intake token
 * @returns string - Full intake link URL
 */
export function generateIntakeLink(baseUrl: string, token: string): string {
  return `${baseUrl}/intake/${token}`;
}

/**
 * Generate SMS message text with intake link
 * @param link - Intake link URL
 * @param customerName - Optional customer name for personalization
 * @returns string - SMS message text
 */
export function generateIntakeSMS(link: string, customerName?: string): string {
  const greeting = customerName ? `Hi ${customerName},` : "Hi,";
  return `${greeting} This is The Service Department. Tap here to enter your job site address, billing address, email for invoicing, and optionally upload a photo of your business card or plans: ${link}`;
}

