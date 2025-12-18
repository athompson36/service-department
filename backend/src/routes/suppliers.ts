import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { validateSupplier, validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError, ConflictError } from "../utils/errors";

export const suppliersRouter = Router();
const routeLogger = logger.withContext('SuppliersRoute');

/**
 * GET /api/suppliers
 * List all suppliers
 */
suppliersRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Fetching suppliers list');
  
  const suppliers = await prisma.supplier.findMany({
    include: {
      _count: {
        select: {
          supplierParts: true,
          purchaseOrders: true,
          supplierInvoices: true,
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  });

  routeLogger.info(`Fetched ${suppliers.length} suppliers`);
  res.json({ data: suppliers });
}));

/**
 * GET /api/suppliers/:id
 * Get a single supplier by ID
 */
suppliersRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching supplier: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier ID format');
  }

  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      supplierParts: {
        include: {
          part: {
            select: {
              id: true,
              name: true,
              category: true,
            },
          },
        },
        take: 10, // Limit to recent parts
      },
      _count: {
        select: {
          supplierParts: true,
          purchaseOrders: true,
          supplierInvoices: true,
        },
      },
    },
  });

  if (!supplier) {
    throw new NotFoundError('Supplier', id);
  }

  routeLogger.info(`Fetched supplier: ${id}`);
  res.json({ data: supplier });
}));

/**
 * POST /api/suppliers
 * Create a new supplier
 */
suppliersRouter.post("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Creating new supplier', { body: req.body });

  // Validation using validation utility
  const validation = validateSupplier(req.body);
  if (!validation.isValid) {
    throw new ValidationError('Validation failed', validation.errors);
  }

  const { name, contactEmail, contactPhone, apiConfigJson } = req.body;

  // Sanitize inputs
  const supplier = await prisma.supplier.create({
    data: {
      name: sanitizeString(name, 255),
      contactEmail: contactEmail ? sanitizeString(contactEmail, 255) : null,
      contactPhone: contactPhone ? sanitizeString(contactPhone, 50) : null,
      apiConfigJson: apiConfigJson || null,
    },
  });

  routeLogger.info(`Created supplier: ${supplier.id}`);
  res.status(201).json({ data: supplier });
}));

/**
 * PUT /api/suppliers/:id
 * Update a supplier
 */
suppliersRouter.put("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, contactEmail, contactPhone, apiConfigJson } = req.body;
  
  routeLogger.debug(`Updating supplier: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier ID format');
  }

  // Check if supplier exists
  const existing = await prisma.supplier.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError('Supplier', id);
  }

  // Build update object
  const data: any = {};
  if (name !== undefined) {
    if (typeof name !== "string" || name.trim().length === 0) {
      throw new ValidationError('Supplier name cannot be empty');
    }
    data.name = sanitizeString(name, 255);
  }
  if (contactEmail !== undefined) {
    if (contactEmail && !validateSupplier({ contactEmail }).isValid) {
      throw new ValidationError('Invalid email format');
    }
    data.contactEmail = contactEmail ? sanitizeString(contactEmail, 255) : null;
  }
  if (contactPhone !== undefined) {
    if (contactPhone && !validateSupplier({ contactPhone }).isValid) {
      throw new ValidationError('Invalid phone format');
    }
    data.contactPhone = contactPhone ? sanitizeString(contactPhone, 50) : null;
  }
  if (apiConfigJson !== undefined) data.apiConfigJson = apiConfigJson;

  const supplier = await prisma.supplier.update({
    where: { id },
    data,
  });

  routeLogger.info(`Updated supplier: ${id}`);
  res.json({ data: supplier });
}));

/**
 * DELETE /api/suppliers/:id
 * Delete a supplier
 */
suppliersRouter.delete("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Deleting supplier: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid supplier ID format');
  }

  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          supplierParts: true,
          purchaseOrders: true,
          supplierInvoices: true,
        },
      },
    },
  });

  if (!supplier) {
    throw new NotFoundError('Supplier', id);
  }

  // Check if supplier is in use
  const totalUsage =
    supplier._count.supplierParts +
    supplier._count.purchaseOrders +
    supplier._count.supplierInvoices;

  if (totalUsage > 0) {
    throw new ConflictError(
      `Cannot delete supplier: it has ${supplier._count.supplierParts} parts, ${supplier._count.purchaseOrders} purchase orders, and ${supplier._count.supplierInvoices} invoices`
    );
  }

  await prisma.supplier.delete({
    where: { id },
  });

  routeLogger.info(`Deleted supplier: ${id}`);
  res.status(204).send();
}));

