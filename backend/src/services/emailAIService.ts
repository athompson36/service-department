/**
 * Email AI Service
 * 
 * Uses OpenAI to draft and improve email content
 */

import { interpretJob } from './openaiService';

/**
 * Draft email using AI
 */
export async function draftEmailWithAI(
  context: {
    type: 'quote' | 'invoice' | 'follow-up' | 'general';
    recipientName?: string;
    jobNumber?: string;
    quoteNumber?: string;
    invoiceNumber?: string;
    notes?: string;
    previousEmails?: string[];
  }
): Promise<{
  subject: string;
  body: string;
  suggestedTone: string;
}> {
  // Build prompt for AI
  const prompt = buildEmailPrompt(context);

  try {
    // Use OpenAI to generate email draft
    // For now, return a structured response
    // In production, this would call OpenAI API
    
    const subject = generateSubject(context);
    const body = generateEmailBody(context, prompt);
    const suggestedTone = 'professional';

    return {
      subject,
      body,
      suggestedTone,
    };
  } catch (error: any) {
    console.error('Error drafting email with AI:', error);
    // Fallback to basic template
    return {
      subject: generateSubject(context),
      body: generateBasicEmailBody(context),
      suggestedTone: 'professional',
    };
  }
}

/**
 * Improve email content with AI
 */
export async function improveEmailWithAI(
  originalContent: string,
  instructions?: string
): Promise<string> {
  // In production, this would use OpenAI to improve the email
  // For now, return the original content
  return originalContent;
}

/**
 * Build prompt for email generation
 */
function buildEmailPrompt(context: {
  type: string;
  recipientName?: string;
  jobNumber?: string;
  quoteNumber?: string;
  invoiceNumber?: string;
  notes?: string;
}): string {
  const parts: string[] = [];

  parts.push(`Generate a ${context.type} email`);

  if (context.recipientName) {
    parts.push(`to ${context.recipientName}`);
  }

  if (context.jobNumber) {
    parts.push(`regarding job ${context.jobNumber}`);
  }

  if (context.quoteNumber) {
    parts.push(`for quote ${context.quoteNumber}`);
  }

  if (context.invoiceNumber) {
    parts.push(`for invoice ${context.invoiceNumber}`);
  }

  if (context.notes) {
    parts.push(`\nContext: ${context.notes}`);
  }

  return parts.join(' ');
}

/**
 * Generate email subject
 */
function generateSubject(context: {
  type: string;
  jobNumber?: string;
  quoteNumber?: string;
  invoiceNumber?: string;
}): string {
  if (context.type === 'quote' && context.quoteNumber) {
    return `Quote ${context.quoteNumber} - The Service Department`;
  }
  if (context.type === 'invoice' && context.invoiceNumber) {
    return `Invoice ${context.invoiceNumber} - The Service Department`;
  }
  if (context.type === 'follow-up' && context.jobNumber) {
    return `Follow-up on Job ${context.jobNumber}`;
  }
  return 'Message from The Service Department';
}

/**
 * Generate email body
 */
function generateEmailBody(
  context: {
    type: string;
    recipientName?: string;
    jobNumber?: string;
    quoteNumber?: string;
    invoiceNumber?: string;
    notes?: string;
  },
  prompt: string
): string {
  const greeting = context.recipientName ? `Dear ${context.recipientName},` : 'Hello,';
  
  let body = `${greeting}\n\n`;

  if (context.type === 'quote') {
    body += `Thank you for your interest in our services. `;
    if (context.quoteNumber) {
      body += `Please find attached quote ${context.quoteNumber}. `;
    }
    body += `We look forward to working with you.\n\n`;
  } else if (context.type === 'invoice') {
    body += `Please find attached invoice ${context.invoiceNumber || ''}. `;
    body += `If you have any questions, please don't hesitate to contact us.\n\n`;
  } else if (context.type === 'follow-up') {
    body += `I wanted to follow up regarding job ${context.jobNumber || ''}. `;
    if (context.notes) {
      body += `${context.notes}\n\n`;
    }
  } else {
    body += context.notes || 'I wanted to reach out to you.\n\n';
  }

  body += `Best regards,\nThe Service Department`;

  return body;
}

/**
 * Generate basic email body (fallback)
 */
function generateBasicEmailBody(context: {
  type: string;
  recipientName?: string;
  notes?: string;
}): string {
  const greeting = context.recipientName ? `Dear ${context.recipientName},` : 'Hello,';
  return `${greeting}\n\n${context.notes || 'I wanted to reach out to you.'}\n\nBest regards,\nThe Service Department`;
}










