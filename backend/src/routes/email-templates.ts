/**
 * Email Templates Routes
 * API endpoints for managing email templates
 */

import { Router, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { asyncHandler, ValidationError, NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  getAllTemplates,
  getTemplateById,
  getDefaultTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  renderTemplate,
  getTemplateVariables,
  EmailTemplateData,
} from '../services/emailTemplateManagementService';
import { validateId, sanitizeString } from '../utils/validation';

const templatesRouter = Router();
const routeLogger = logger.withContext('EmailTemplatesRoutes');

// All routes require authentication and admin access
templatesRouter.use(authenticateApiKey);
templatesRouter.use(requireAdmin);

/**
 * GET /api/email-templates
 * Get all email templates
 */
templatesRouter.get('/', asyncHandler(async (req, res: Response) => {
  const { type, isActive } = req.query;

  const filters: any = {};
  if (type) {
    filters.type = sanitizeString(type as string, 50);
  }
  if (isActive !== undefined) {
    filters.isActive = isActive === 'true';
  }

  routeLogger.debug('Getting email templates', { filters });

  const templates = await getAllTemplates(filters);

  res.json({
    success: true,
    data: templates,
  });
}));

/**
 * GET /api/email-templates/variables/:type
 * Get available template variables for a type
 */
templatesRouter.get('/variables/:type', asyncHandler(async (req, res: Response) => {
  const { type } = req.params;

  const variables = getTemplateVariables(type);

  res.json({
    success: true,
    data: variables,
  });
}));

/**
 * GET /api/email-templates/default/:type
 * Get default template for a type
 */
templatesRouter.get('/default/:type', asyncHandler(async (req, res: Response) => {
  const { type } = req.params;

  const template = await getDefaultTemplate(type);

  if (!template) {
    throw new NotFoundError('Default template', type);
  }

  res.json({
    success: true,
    data: template,
  });
}));

/**
 * GET /api/email-templates/:id
 * Get template by ID
 */
templatesRouter.get('/:id', asyncHandler(async (req, res: Response) => {
  const { id } = req.params;

  if (!validateId(id)) {
    throw new ValidationError('Invalid template ID format');
  }

  const template = await getTemplateById(id);

  res.json({
    success: true,
    data: template,
  });
}));

/**
 * POST /api/email-templates
 * Create new email template
 */
templatesRouter.post('/', asyncHandler(async (req, res: Response) => {
  const { name, description, type, subject, bodyHtml, bodyText, variables, isDefault, isActive } = req.body;

  if (!name || !type || !subject || !bodyHtml) {
    throw new ValidationError('name, type, subject, and bodyHtml are required');
  }

  const validTypes = ['quote', 'invoice', 'general', 'payment_reminder', 'quote_followup'];
  if (!validTypes.includes(type)) {
    throw new ValidationError(`Invalid type. Must be one of: ${validTypes.join(', ')}`);
  }

  const templateData: EmailTemplateData = {
    name: sanitizeString(name, 200),
    description: description ? sanitizeString(description, 1000) : undefined,
    type,
    subject: sanitizeString(subject, 500),
    bodyHtml,
    bodyText: bodyText || undefined,
    variables: variables || undefined,
    isDefault: isDefault === true,
    isActive: isActive !== false,
  };

  routeLogger.debug('Creating email template', { name, type });

  const template = await createTemplate(templateData);

  res.json({
    success: true,
    data: template,
    message: 'Email template created successfully',
  });
}));

/**
 * PUT /api/email-templates/:id
 * Update email template
 */
templatesRouter.put('/:id', asyncHandler(async (req, res: Response) => {
  const { id } = req.params;
  const { name, description, type, subject, bodyHtml, bodyText, variables, isDefault, isActive } = req.body;

  if (!validateId(id)) {
    throw new ValidationError('Invalid template ID format');
  }

  const updateData: Partial<EmailTemplateData> = {};

  if (name) updateData.name = sanitizeString(name, 200);
  if (description !== undefined) updateData.description = sanitizeString(description, 1000);
  if (type) {
    const validTypes = ['quote', 'invoice', 'general', 'payment_reminder', 'quote_followup'];
    if (!validTypes.includes(type)) {
      throw new ValidationError(`Invalid type. Must be one of: ${validTypes.join(', ')}`);
    }
    updateData.type = type;
  }
  if (subject) updateData.subject = sanitizeString(subject, 500);
  if (bodyHtml) updateData.bodyHtml = bodyHtml;
  if (bodyText !== undefined) updateData.bodyText = bodyText;
  if (variables !== undefined) updateData.variables = variables;
  if (isDefault !== undefined) updateData.isDefault = isDefault === true;
  if (isActive !== undefined) updateData.isActive = isActive === true;

  routeLogger.debug('Updating email template', { id });

  const template = await updateTemplate(id, updateData);

  res.json({
    success: true,
    data: template,
    message: 'Email template updated successfully',
  });
}));

/**
 * DELETE /api/email-templates/:id
 * Delete email template
 */
templatesRouter.delete('/:id', asyncHandler(async (req, res: Response) => {
  const { id } = req.params;

  if (!validateId(id)) {
    throw new ValidationError('Invalid template ID format');
  }

  routeLogger.debug('Deleting email template', { id });

  await deleteTemplate(id);

  res.json({
    success: true,
    message: 'Email template deleted successfully',
  });
}));

/**
 * POST /api/email-templates/:id/render
 * Render template with variables
 */
templatesRouter.post('/:id/render', asyncHandler(async (req, res: Response) => {
  const { id } = req.params;
  const { variables } = req.body;

  if (!validateId(id)) {
    throw new ValidationError('Invalid template ID format');
  }

  if (!variables || typeof variables !== 'object') {
    throw new ValidationError('variables object is required');
  }

  const template = await getTemplateById(id);
  const rendered = renderTemplate(template, variables);

  res.json({
    success: true,
    data: rendered,
  });
}));

export default templatesRouter;

