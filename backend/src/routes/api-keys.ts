import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { authenticateApiKey, generateApiKey, hashApiKey } from "../middleware/auth";
import { requireAdmin } from "../middleware/authorization";
import { AuthenticatedRequest } from "../middleware/auth";
import { validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError, ForbiddenError } from "../utils/errors";
import { rotateApiKey, getKeysNeedingRotation, checkKeyRotation } from "../utils/apiKeyRotation";

export const apiKeysRouter = Router();
const routeLogger = logger.withContext('APIKeysRoute');

// All API key management routes require authentication
apiKeysRouter.use(authenticateApiKey);

/**
 * POST /api/api-keys
 * Create a new API key
 */
apiKeysRouter.post("/", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { name, userId, permissions, rateLimit, expiresAt } = (req as any).body;
  
  routeLogger.debug('Creating API key', { name, userId });

  if (!name) {
    throw new ValidationError('name is required');
  }

  // Validate userId if provided
  if (userId && !validateId(userId)) {
    throw new ValidationError('Invalid user ID format');
  }

  // Sanitize name
  const sanitizedName = sanitizeString(name, 255);

  // Validate expiresAt if provided
  let expiresAtDate = null;
  if (expiresAt) {
    expiresAtDate = new Date(expiresAt);
    if (isNaN(expiresAtDate.getTime())) {
      throw new ValidationError('Invalid expiresAt date format');
    }
  }

  // Validate rateLimit if provided
  if (rateLimit !== undefined && (isNaN(parseInt(rateLimit.toString())) || parseInt(rateLimit.toString()) <= 0)) {
    throw new ValidationError('rateLimit must be a positive number');
  }

  // Generate new API key
  const apiKey = await generateApiKey();
  const hashedKey = await hashApiKey(apiKey);

  // Create API key record
  const keyRecord = await prisma.apiKey.create({
    data: {
      key: hashedKey,
      name: sanitizedName,
      userId: userId || null,
      permissions: permissions || null,
      rateLimit: rateLimit ? parseInt(rateLimit.toString()) : null,
      expiresAt: expiresAtDate,
      isActive: true,
    },
  });

  routeLogger.info(`Created API key: ${keyRecord.id}`);
  // Return the plain key only once (for security, it won't be shown again)
  res.status(201).json({
    data: {
      id: keyRecord.id,
      name: keyRecord.name,
      apiKey: apiKey, // Only returned on creation
      rateLimit: keyRecord.rateLimit,
      expiresAt: keyRecord.expiresAt,
      createdAt: keyRecord.createdAt,
    },
    message: "API key created successfully. Save this key securely - it will not be shown again.",
  });
}));

/**
 * GET /api/api-keys
 * List all API keys (for the authenticated user)
 */
apiKeysRouter.get("/", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.debug('Fetching API keys', { userId: req.apiKey?.userId });
  
  const keys = await prisma.apiKey.findMany({
    where: {
      userId: req.apiKey?.userId || undefined,
    },
    select: {
      id: true,
      name: true,
      userId: true,
      permissions: true,
      rateLimit: true,
      lastUsedAt: true,
      expiresAt: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      // Don't return the hashed key
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  routeLogger.info(`Fetched ${keys.length} API keys`);
  res.json({ data: keys });
}));

/**
 * GET /api/api-keys/:id
 * Get a specific API key
 */
apiKeysRouter.get("/:id", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Fetching API key: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid API key ID format');
  }

  const key = await prisma.apiKey.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      userId: true,
      permissions: true,
      rateLimit: true,
      lastUsedAt: true,
      expiresAt: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!key) {
    throw new NotFoundError('API key', id);
  }

  // Check if user has permission to view this key
  if (req.apiKey?.userId && key.userId !== req.apiKey.userId) {
    throw new ForbiddenError('You don\'t have permission to view this API key');
  }

  routeLogger.info(`Fetched API key: ${id}`);
  res.json({ data: key });
}));

/**
 * PUT /api/api-keys/:id
 * Update an API key
 */
apiKeysRouter.put("/:id", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  const { name, permissions, rateLimit, expiresAt, isActive } = (req as any).body;
  
  routeLogger.debug(`Updating API key: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid API key ID format');
  }

  const key = await prisma.apiKey.findUnique({
    where: { id },
  });

  if (!key) {
    throw new NotFoundError('API key', id);
  }

  // Check permissions
  if (req.apiKey?.userId && key.userId !== req.apiKey.userId) {
    throw new ForbiddenError('You don\'t have permission to update this API key');
  }

  const updateData: any = {};
  if (name !== undefined) updateData.name = sanitizeString(name, 255);
  if (permissions !== undefined) updateData.permissions = permissions;
  if (rateLimit !== undefined) {
    const rateLimitNum = parseInt(rateLimit.toString());
    if (isNaN(rateLimitNum) || rateLimitNum <= 0) {
      throw new ValidationError('rateLimit must be a positive number');
    }
    updateData.rateLimit = rateLimitNum;
  }
  if (expiresAt !== undefined) {
    if (expiresAt) {
      const expiresAtDate = new Date(expiresAt);
      if (isNaN(expiresAtDate.getTime())) {
        throw new ValidationError('Invalid expiresAt date format');
      }
      updateData.expiresAt = expiresAtDate;
    } else {
      updateData.expiresAt = null;
    }
  }
  if (isActive !== undefined) updateData.isActive = isActive === true;

  const updated = await prisma.apiKey.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      name: true,
      userId: true,
      permissions: true,
      rateLimit: true,
      lastUsedAt: true,
      expiresAt: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  routeLogger.info(`Updated API key: ${id}`);
  res.json({ data: updated });
}));

/**
 * DELETE /api/api-keys/:id
 * Delete (deactivate) an API key
 */
apiKeysRouter.delete("/:id", asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Deactivating API key: ${id}`);

  if (!validateId(id)) {
    throw new ValidationError('Invalid API key ID format');
  }

  const key = await prisma.apiKey.findUnique({
    where: { id },
  });

  if (!key) {
    throw new NotFoundError('API key', id);
  }

  // Check permissions
  if (req.apiKey?.userId && key.userId !== req.apiKey.userId) {
    throw new ForbiddenError('You don\'t have permission to delete this API key');
  }

  // Deactivate instead of deleting (for audit trail)
  await prisma.apiKey.update({
    where: { id },
    data: { isActive: false },
  });

  routeLogger.info(`Deactivated API key: ${id}`);
  res.status(204).send();
}));

/**
 * POST /api/api-keys/:id/rotate
 * Rotate an API key
 */
apiKeysRouter.post('/:id/rotate', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  const userId = req.user?.id;

  if (!validateId(id)) {
    throw new ValidationError('Invalid API key ID');
  }

  if (!userId) {
    throw new ForbiddenError('User ID required');
  }

  const result = await rotateApiKey(id, userId, {
    autoRotate: false,
    notifyOnRotation: true,
  });

  if (!result.success) {
    throw new ValidationError(result.error || 'Failed to rotate API key');
  }

  res.json({
    success: true,
    data: {
      newKey: result.newKey,
      message: 'API key rotated successfully. Save the new key - it will not be shown again.',
    },
  });
}));

/**
 * GET /api/api-keys/rotation/check
 * Check which keys need rotation
 */
apiKeysRouter.get('/rotation/check', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const keysNeedingRotation = await getKeysNeedingRotation({
    maxAge: 90,
    warningDays: 7,
  });

  res.json({
    success: true,
    data: keysNeedingRotation,
  });
}));

/**
 * GET /api/api-keys/:id/rotation/status
 * Check rotation status for a specific key
 */
apiKeysRouter.get('/:id/rotation/status', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;

  if (!validateId(id)) {
    throw new ValidationError('Invalid API key ID');
  }

  const status = await checkKeyRotation(id, {
    maxAge: 90,
    warningDays: 7,
  });

  res.json({
    success: true,
    data: status,
  });
}));










