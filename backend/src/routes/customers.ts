import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { validateCustomer, validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, sendErrorResponse, NotFoundError, ValidationError } from "../utils/errors";
import { parsePaginationParams, createPaginatedResponse } from "../utils/pagination";
import { parseSearchParams, buildSearchWhere, buildSortOrder } from "../utils/search";
import { exportToCSV, exportToJSON, exportToExcel } from "../utils/export";

export const customersRouter = Router();
const routeLogger = logger.withContext('CustomersRoute');

/**
 * GET /api/customers
 * List all customers with pagination, search, and filtering
 */
customersRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Fetching customers list', { query: req.query });
  
  // Parse pagination
  const { skip, take, page, pageSize } = parsePaginationParams(req.query);
  
  // Parse search and filters
  const searchParams = parseSearchParams(req.query, ['name', 'primaryEmail', 'phone']);
  const where = buildSearchWhere(searchParams, ['name', 'primaryEmail', 'phone']);
  const orderBy = buildSortOrder(searchParams.sortBy, searchParams.sortOrder, 'createdAt');

  // Get total count for pagination
  const total = await prisma.customer.count({ where });

  // Fetch customers
  const customers = await prisma.customer.findMany({
    where,
    include: {
      billingProfiles: true,
      _count: {
        select: {
          jobs: true,
        },
      },
    },
    orderBy,
    skip,
    take,
  });

  routeLogger.info(`Fetched ${customers.length} customers (page ${page})`);
  res.json(createPaginatedResponse(customers, page, pageSize, total));
}));

/**
 * GET /api/customers/:id
 * Get a single customer by ID
 */
customersRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching customer: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid customer ID format');
  }

  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      billingProfiles: true,
      jobs: {
        take: 10,
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });

  if (!customer) {
    throw new NotFoundError('Customer', id);
  }

  routeLogger.info(`Fetched customer: ${id}`);
  res.json({ data: customer });
}));

/**
 * @swagger
 * /api/customers:
 *   post:
 *     summary: Create a new customer
 *     tags: [Customers]
 *     security:
 *       - ApiKeyAuth: []
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *                 example: "John Doe"
 *               phone:
 *                 type: string
 *                 example: "555-1234"
 *               primaryEmail:
 *                 type: string
 *                 example: "john@example.com"
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Customer created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Customer'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
customersRouter.post("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Creating new customer', { body: req.body });

  // Validate input
  const validation = validateCustomer(req.body);
  if (!validation.isValid) {
    throw new ValidationError('Validation failed', validation.errors);
  }

  // Sanitize inputs
  const { name, phone, primaryEmail, notes } = req.body;
  const sanitizedData = {
    name: sanitizeString(name, 255),
    phone: phone ? sanitizeString(phone, 50) : null,
    primaryEmail: primaryEmail ? sanitizeString(primaryEmail, 255) : null,
    notes: notes ? sanitizeString(notes, 5000) : null,
  };

  const customer = await prisma.customer.create({
    data: sanitizedData,
    include: {
      billingProfiles: true,
    },
  });

  routeLogger.info(`Created customer: ${customer.id}`);
  res.status(201).json({ data: customer });
}));

/**
 * PUT /api/customers/:id
 * Update a customer
 */
customersRouter.put("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Updating customer: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid customer ID format');
  }

  // Check if customer exists
  const existing = await prisma.customer.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError('Customer', id);
  }

  // Validate update data (only validate fields that are being updated)
  const updateData: any = {};
  if (req.body.name !== undefined) {
    if (typeof req.body.name !== "string" || req.body.name.trim().length === 0) {
      throw new ValidationError('Customer name cannot be empty');
    }
    updateData.name = sanitizeString(req.body.name, 255);
  }
  if (req.body.phone !== undefined) {
    updateData.phone = req.body.phone ? sanitizeString(req.body.phone, 50) : null;
  }
  if (req.body.primaryEmail !== undefined) {
    if (req.body.primaryEmail && !validateCustomer({ primaryEmail: req.body.primaryEmail }).isValid) {
      throw new ValidationError('Invalid email format');
    }
    updateData.primaryEmail = req.body.primaryEmail ? sanitizeString(req.body.primaryEmail, 255) : null;
  }
  if (req.body.notes !== undefined) {
    updateData.notes = req.body.notes ? sanitizeString(req.body.notes, 5000) : null;
  }

  const customer = await prisma.customer.update({
    where: { id },
    data: updateData,
    include: {
      billingProfiles: true,
    },
  });

  routeLogger.info(`Updated customer: ${id}`);
  res.json({ data: customer });
}));

/**
 * DELETE /api/customers/:id
 * Delete a customer
 */
customersRouter.delete("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Deleting customer: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid customer ID format');
  }

  const customer = await prisma.customer.findUnique({
    where: { id },
  });

  if (!customer) {
    throw new NotFoundError('Customer', id);
  }

  await prisma.customer.delete({
    where: { id },
  });

  routeLogger.info(`Deleted customer: ${id}`);
  res.status(204).send();
}));

/**
 * POST /api/customers/bulk-update
 * Bulk update multiple customers
 */
customersRouter.post("/bulk-update", asyncHandler(async (req: Request, res: Response) => {
  const { ids, data } = req.body;

  routeLogger.debug('Bulk updating customers', { count: ids?.length });

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('ids must be a non-empty array');
  }

  if (!data || typeof data !== 'object') {
    throw new ValidationError('data must be an object');
  }

  // Validate all IDs
  for (const id of ids) {
    if (!validateId(id)) {
      throw new ValidationError(`Invalid customer ID: ${id}`);
    }
  }

  // Validate update data
  const updateData: any = {};
  if (data.name !== undefined) {
    if (typeof data.name !== "string" || data.name.trim().length === 0) {
      throw new ValidationError('Customer name cannot be empty');
    }
    updateData.name = sanitizeString(data.name, 255);
  }
  if (data.phone !== undefined) {
    updateData.phone = data.phone ? sanitizeString(data.phone, 50) : null;
  }
  if (data.primaryEmail !== undefined) {
    if (data.primaryEmail && !validateCustomer({ primaryEmail: data.primaryEmail }).isValid) {
      throw new ValidationError('Invalid email format');
    }
    updateData.primaryEmail = data.primaryEmail ? sanitizeString(data.primaryEmail, 255) : null;
  }
  if (data.notes !== undefined) {
    updateData.notes = data.notes ? sanitizeString(data.notes, 5000) : null;
  }

  // Perform bulk update
  const result = await prisma.customer.updateMany({
    where: {
      id: { in: ids },
    },
    data: updateData,
  });

  routeLogger.info(`Bulk updated ${result.count} customers`);
  res.json({
    data: {
      updated: result.count,
      ids,
    },
  });
}));

/**
 * POST /api/customers/bulk-delete
 * Bulk delete multiple customers
 */
customersRouter.post("/bulk-delete", asyncHandler(async (req: Request, res: Response) => {
  const { ids } = req.body;

  routeLogger.debug('Bulk deleting customers', { count: ids?.length });

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('ids must be a non-empty array');
  }

  // Validate all IDs
  for (const id of ids) {
    if (!validateId(id)) {
      throw new ValidationError(`Invalid customer ID: ${id}`);
    }
  }

  // Perform bulk delete
  const result = await prisma.customer.deleteMany({
    where: {
      id: { in: ids },
    },
  });

  routeLogger.info(`Bulk deleted ${result.count} customers`);
  res.json({
    data: {
      deleted: result.count,
      ids,
    },
  });
}));

/**
 * GET /api/customers/export
 * Export customers to CSV, JSON, or Excel
 */
customersRouter.get("/export", asyncHandler(async (req: Request, res: Response) => {
  const { format = 'csv' } = req.query;
  const filename = `customers-${new Date().toISOString().split('T')[0]}`;

  routeLogger.debug('Exporting customers', { format });

  // Parse search and filters (same as list endpoint)
  const searchParams = parseSearchParams(req.query, ['name', 'primaryEmail', 'phone']);
  const where = buildSearchWhere(searchParams, ['name', 'primaryEmail', 'phone']);
  const orderBy = buildSortOrder(searchParams.sortBy, searchParams.sortOrder, 'createdAt');

  // Fetch all matching customers (no pagination for export)
  const customers = await prisma.customer.findMany({
    where,
    include: {
      _count: {
        select: {
          jobs: true,
        },
      },
    },
    orderBy,
  });

  // Flatten data for export
  const exportData = customers.map((customer: any) => ({
    id: customer.id,
    name: customer.name,
    phone: customer.phone || '',
    email: customer.primaryEmail || '',
    notes: customer.notes || '',
    jobCount: customer._count.jobs,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
  }));

  // Export based on format
  switch (format) {
    case 'csv':
      exportToCSV(res, exportData, filename, ['id', 'name', 'phone', 'email', 'notes', 'jobCount', 'createdAt', 'updatedAt']);
      break;
    case 'json':
      exportToJSON(res, exportData, filename);
      break;
    case 'excel':
    case 'xlsx':
      await exportToExcel(res, exportData, filename, ['id', 'name', 'phone', 'email', 'notes', 'jobCount', 'createdAt', 'updatedAt']);
      break;
    default:
      throw new ValidationError(`Unsupported export format: ${format}. Supported: csv, json, excel`);
  }

  routeLogger.info(`Exported ${exportData.length} customers as ${format}`);
}));
