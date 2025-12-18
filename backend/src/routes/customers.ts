import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { validateCustomer, validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, sendErrorResponse, NotFoundError, ValidationError } from "../utils/errors";

export const customersRouter = Router();
const routeLogger = logger.withContext('CustomersRoute');

/**
 * GET /api/customers
 * List all customers
 */
customersRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Fetching customers list');
  
  const customers = await prisma.customer.findMany({
    include: {
      billingProfiles: true,
      _count: {
        select: {
          jobs: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  routeLogger.info(`Fetched ${customers.length} customers`);
  res.json({
    data: customers,
  });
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
