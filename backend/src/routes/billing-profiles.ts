import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { validateId, sanitizeString, validateEmail, validateAddress } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";

export const billingProfilesRouter = Router();
const routeLogger = logger.withContext('BillingProfilesRoute');

/**
 * GET /api/billing-profiles
 * List all billing profiles (optional: filter by customerId query param)
 */
billingProfilesRouter.get("/billing-profiles", asyncHandler(async (req: Request, res: Response) => {
  const { customerId } = req.query;
  
  routeLogger.debug('Fetching billing profiles', { customerId });

  const where: any = {};
  if (customerId) {
    if (!validateId(customerId as string)) {
      throw new ValidationError('Invalid customer ID format');
    }
    where.customerId = customerId as string;
  }

  const billingProfiles = await prisma.billingProfile.findMany({
    where,
    include: {
      customer: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: [
      { isDefault: "desc" },
      { createdAt: "desc" },
    ],
  });

  routeLogger.info(`Fetched ${billingProfiles.length} billing profiles`);
  res.json({ data: billingProfiles });
}));

/**
 * GET /api/customers/:customerId/billing-profiles
 * List all billing profiles for a customer
 */
billingProfilesRouter.get("/customers/:customerId/billing-profiles", asyncHandler(async (req: Request, res: Response) => {
  const { customerId } = req.params;
  
  routeLogger.debug(`Fetching billing profiles for customer: ${customerId}`);

  // Validate ID format
  if (!validateId(customerId)) {
    throw new ValidationError('Invalid customer ID format');
  }

  // Verify customer exists
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    throw new NotFoundError('Customer', customerId);
  }

  const billingProfiles = await prisma.billingProfile.findMany({
    where: { customerId },
    orderBy: [
      { isDefault: "desc" },
      { createdAt: "desc" },
    ],
  });

  routeLogger.info(`Fetched ${billingProfiles.length} billing profiles for customer: ${customerId}`);
  res.json({ data: billingProfiles });
}));

/**
 * GET /api/billing-profiles/:id
 * Get a single billing profile by ID
 */
billingProfilesRouter.get("/billing-profiles/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching billing profile: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid billing profile ID format');
  }

  const billingProfile = await prisma.billingProfile.findUnique({
    where: { id },
    include: {
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
        },
      },
    },
  });

  if (!billingProfile) {
    throw new NotFoundError('Billing profile', id);
  }

  routeLogger.info(`Fetched billing profile: ${id}`);
  res.json({ data: billingProfile });
}));

/**
 * POST /api/customers/:customerId/billing-profiles
 * Create a new billing profile for a customer
 */
billingProfilesRouter.post("/customers/:customerId/billing-profiles", asyncHandler(async (req: Request, res: Response) => {
  const { customerId } = req.params;
  const {
    label,
    billingName,
    billingAddressLine1,
    billingAddressLine2,
    city,
    state,
    postalCode,
    country,
    billingEmail,
    billingPhone,
    isDefault,
  } = req.body;
  
  routeLogger.debug(`Creating billing profile for customer: ${customerId}`);

  // Validate ID format
  if (!validateId(customerId)) {
    throw new ValidationError('Invalid customer ID format');
  }

  // Verify customer exists
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    throw new NotFoundError('Customer', customerId);
  }

  // Validate address
  const addressValidation = validateAddress({
    line1: billingAddressLine1,
    line2: billingAddressLine2,
    city,
    state,
    postalCode,
  });
  if (!addressValidation.isValid) {
    throw new ValidationError('Address validation failed', addressValidation.errors);
  }

  // Validate required fields
  if (!billingName) {
    throw new ValidationError('Billing name is required');
  }

  // Validate email if provided
  if (billingEmail && !validateEmail(billingEmail)) {
    throw new ValidationError('Invalid billing email format');
  }

  // If this is set as default, unset other defaults for this customer
  if (isDefault === true) {
    await prisma.billingProfile.updateMany({
      where: {
        customerId,
        isDefault: true,
      },
      data: {
        isDefault: false,
      },
    });
  }

  // Sanitize inputs
  const billingProfile = await prisma.billingProfile.create({
    data: {
      customerId,
      label: label ? sanitizeString(label, 100) : null,
      billingName: sanitizeString(billingName, 255),
      billingAddressLine1: sanitizeString(billingAddressLine1, 255),
      billingAddressLine2: billingAddressLine2 ? sanitizeString(billingAddressLine2, 255) : null,
      city: sanitizeString(city, 100),
      state: sanitizeString(state, 2).toUpperCase(),
      postalCode: sanitizeString(postalCode, 10),
      country: country ? sanitizeString(country, 50) : "USA",
      billingEmail: billingEmail ? sanitizeString(billingEmail, 255) : null,
      billingPhone: billingPhone ? sanitizeString(billingPhone, 50) : null,
      isDefault: isDefault === true,
    },
    include: {
      customer: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  routeLogger.info(`Created billing profile: ${billingProfile.id}`);
  res.status(201).json({ data: billingProfile });
}));

/**
 * PUT /api/billing-profiles/:id
 * Update a billing profile
 */
billingProfilesRouter.put("/billing-profiles/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const updateData = req.body;
  
  routeLogger.debug(`Updating billing profile: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid billing profile ID format');
  }

  // Check if billing profile exists
  const existing = await prisma.billingProfile.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError('Billing profile', id);
  }

  // Validate address if being updated
  if (updateData.billingAddressLine1 !== undefined || updateData.city !== undefined || 
      updateData.state !== undefined || updateData.postalCode !== undefined) {
    const addressData = {
      line1: updateData.billingAddressLine1 || existing.billingAddressLine1,
      line2: updateData.billingAddressLine2 !== undefined ? updateData.billingAddressLine2 : existing.billingAddressLine2,
      city: updateData.city || existing.city,
      state: updateData.state || existing.state,
      postalCode: updateData.postalCode || existing.postalCode,
    };
    const addressValidation = validateAddress(addressData);
    if (!addressValidation.isValid) {
      throw new ValidationError('Address validation failed', addressValidation.errors);
    }
  }

  // Validate email if being updated
  if (updateData.billingEmail !== undefined && updateData.billingEmail && !validateEmail(updateData.billingEmail)) {
    throw new ValidationError('Invalid billing email format');
  }

  // If setting as default, unset other defaults for this customer
  if (updateData.isDefault === true) {
    await prisma.billingProfile.updateMany({
      where: {
        customerId: existing.customerId,
        isDefault: true,
        id: { not: id },
      },
      data: {
        isDefault: false,
      },
    });
  }

  // Build update object
  const data: any = {};
  if (updateData.label !== undefined) data.label = updateData.label ? sanitizeString(updateData.label, 100) : null;
  if (updateData.billingName !== undefined) data.billingName = sanitizeString(updateData.billingName, 255);
  if (updateData.billingAddressLine1 !== undefined) data.billingAddressLine1 = sanitizeString(updateData.billingAddressLine1, 255);
  if (updateData.billingAddressLine2 !== undefined) data.billingAddressLine2 = updateData.billingAddressLine2 ? sanitizeString(updateData.billingAddressLine2, 255) : null;
  if (updateData.city !== undefined) data.city = sanitizeString(updateData.city, 100);
  if (updateData.state !== undefined) data.state = sanitizeString(updateData.state, 2).toUpperCase();
  if (updateData.postalCode !== undefined) data.postalCode = sanitizeString(updateData.postalCode, 10);
  if (updateData.country !== undefined) data.country = sanitizeString(updateData.country, 50);
  if (updateData.billingEmail !== undefined) data.billingEmail = updateData.billingEmail ? sanitizeString(updateData.billingEmail, 255) : null;
  if (updateData.billingPhone !== undefined) data.billingPhone = updateData.billingPhone ? sanitizeString(updateData.billingPhone, 50) : null;
  if (updateData.isDefault !== undefined) data.isDefault = updateData.isDefault === true;

  const billingProfile = await prisma.billingProfile.update({
    where: { id },
    data,
    include: {
      customer: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  routeLogger.info(`Updated billing profile: ${id}`);
  res.json({ data: billingProfile });
}));

/**
 * DELETE /api/billing-profiles/:id
 * Delete a billing profile
 */
billingProfilesRouter.delete("/billing-profiles/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Deleting billing profile: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid billing profile ID format');
  }

  const billingProfile = await prisma.billingProfile.findUnique({
    where: { id },
  });

  if (!billingProfile) {
    throw new NotFoundError('Billing profile', id);
  }

  await prisma.billingProfile.delete({
    where: { id },
  });

  routeLogger.info(`Deleted billing profile: ${id}`);
  res.status(204).send();
}));

