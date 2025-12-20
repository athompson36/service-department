/**
 * Email Template Management Service
 * CRUD operations for email templates
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const templateLogger = logger.withContext('EmailTemplateManagement');

export interface EmailTemplateData {
  name: string;
  description?: string;
  type: 'quote' | 'invoice' | 'general' | 'payment_reminder' | 'quote_followup';
  subject: string;
  bodyHtml: string;
  bodyText?: string;
  variables?: Record<string, any>;
  isDefault?: boolean;
  isActive?: boolean;
}

export interface TemplateVariable {
  name: string;
  description: string;
  example: string;
}

/**
 * Get all email templates
 */
export async function getAllTemplates(filters?: {
  type?: string;
  isActive?: boolean;
}): Promise<any[]> {
  const where: any = {};

  if (filters?.type) {
    where.type = filters.type;
  }

  if (filters?.isActive !== undefined) {
    where.isActive = filters.isActive;
  }

  return await prisma.emailTemplate.findMany({
    where,
    orderBy: [
      { type: 'asc' },
      { isDefault: 'desc' },
      { name: 'asc' },
    ],
  });
}

/**
 * Get template by ID
 */
export async function getTemplateById(id: string): Promise<any> {
  const template = await prisma.emailTemplate.findUnique({
    where: { id },
  });

  if (!template) {
    throw new Error('Email template not found');
  }

  return template;
}

/**
 * Get default template for type
 */
export async function getDefaultTemplate(type: string): Promise<any | null> {
  return await prisma.emailTemplate.findFirst({
    where: {
      type,
      isDefault: true,
      isActive: true,
    },
  });
}

/**
 * Create email template
 */
export async function createTemplate(data: EmailTemplateData): Promise<any> {
  templateLogger.debug('Creating email template', { name: data.name, type: data.type });

  // If this is set as default, unset other defaults of the same type
  if (data.isDefault) {
    await prisma.emailTemplate.updateMany({
      where: {
        type: data.type,
        isDefault: true,
      },
      data: {
        isDefault: false,
      },
    });
  }

  const template = await prisma.emailTemplate.create({
    data: {
      name: data.name,
      description: data.description,
      type: data.type,
      subject: data.subject,
      bodyHtml: data.bodyHtml,
      bodyText: data.bodyText,
      variables: data.variables || {},
      isDefault: data.isDefault || false,
      isActive: data.isActive !== false,
    },
  });

  templateLogger.info('Email template created', { id: template.id, name: template.name });
  return template;
}

/**
 * Update email template
 */
export async function updateTemplate(id: string, data: Partial<EmailTemplateData>): Promise<any> {
  templateLogger.debug('Updating email template', { id });

  const existing = await prisma.emailTemplate.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new Error('Email template not found');
  }

  // If setting as default, unset other defaults of the same type
  if (data.isDefault === true) {
    await prisma.emailTemplate.updateMany({
      where: {
        type: existing.type,
        isDefault: true,
        id: { not: id },
      },
      data: {
        isDefault: false,
      },
    });
  }

  const template = await prisma.emailTemplate.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.type && { type: data.type }),
      ...(data.subject && { subject: data.subject }),
      ...(data.bodyHtml && { bodyHtml: data.bodyHtml }),
      ...(data.bodyText !== undefined && { bodyText: data.bodyText }),
      ...(data.variables !== undefined && { variables: data.variables }),
      ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    },
  });

  templateLogger.info('Email template updated', { id: template.id });
  return template;
}

/**
 * Delete email template
 */
export async function deleteTemplate(id: string): Promise<void> {
  templateLogger.debug('Deleting email template', { id });

  const template = await prisma.emailTemplate.findUnique({
    where: { id },
  });

  if (!template) {
    throw new Error('Email template not found');
  }

  // Don't allow deleting default templates
  if (template.isDefault) {
    throw new Error('Cannot delete default template. Set another template as default first.');
  }

  await prisma.emailTemplate.delete({
    where: { id },
  });

  templateLogger.info('Email template deleted', { id });
}

/**
 * Render template with variables
 */
export function renderTemplate(template: any, variables: Record<string, any>): {
  subject: string;
  bodyHtml: string;
  bodyText?: string;
} {
  let subject = template.subject;
  let bodyHtml = template.bodyHtml;
  let bodyText = template.bodyText || '';

  // Replace variables in format [VariableName] or {{variableName}}
  const replaceVariables = (text: string): string => {
    let result = text;

    // Replace [VariableName] format
    result = result.replace(/\[(\w+)\]/g, (match, varName) => {
      const value = variables[varName] || variables[varName.toLowerCase()] || match;
      return String(value);
    });

    // Replace {{variableName}} format
    result = result.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
      const value = variables[varName] || variables[varName.toLowerCase()] || match;
      return String(value);
    });

    return result;
  };

  return {
    subject: replaceVariables(subject),
    bodyHtml: replaceVariables(bodyHtml),
    bodyText: bodyText ? replaceVariables(bodyText) : undefined,
  };
}

/**
 * Get available template variables for a type
 */
export function getTemplateVariables(type: string): TemplateVariable[] {
  const commonVariables: TemplateVariable[] = [
    { name: 'CustomerName', description: 'Customer name', example: 'John Doe' },
    { name: 'CompanyName', description: 'Company name', example: 'The Service Department' },
  ];

  switch (type) {
    case 'quote':
      return [
        ...commonVariables,
        { name: 'QuoteNumber', description: 'Quote number', example: 'Q24-066' },
        { name: 'Amount', description: 'Quote total amount', example: '$1,250.00' },
        { name: 'ExpirationDate', description: 'Quote expiration date', example: '2024-12-31' },
      ];

    case 'invoice':
      return [
        ...commonVariables,
        { name: 'InvoiceNumber', description: 'Invoice number', example: 'INV-2024-001' },
        { name: 'Amount', description: 'Invoice total amount', example: '$1,250.00' },
        { name: 'DueDate', description: 'Invoice due date', example: '2024-12-31' },
        { name: 'PaymentLink', description: 'Online payment link', example: 'https://...' },
      ];

    case 'payment_reminder':
      return [
        ...commonVariables,
        { name: 'InvoiceNumber', description: 'Invoice number', example: 'INV-2024-001' },
        { name: 'Amount', description: 'Amount due', example: '$1,250.00' },
        { name: 'DueDate', description: 'Due date', example: '2024-12-31' },
        { name: 'DaysOverdue', description: 'Days overdue', example: '5' },
      ];

    case 'quote_followup':
      return [
        ...commonVariables,
        { name: 'QuoteNumber', description: 'Quote number', example: 'Q24-066' },
        { name: 'Amount', description: 'Quote amount', example: '$1,250.00' },
      ];

    default:
      return commonVariables;
  }
}

