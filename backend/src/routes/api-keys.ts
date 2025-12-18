import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { authenticateApiKey, generateApiKey, hashApiKey } from "../middleware/auth";
import { AuthenticatedRequest } from "../middleware/auth";

export const apiKeysRouter = Router();

// All API key management routes require authentication
apiKeysRouter.use(authenticateApiKey);

/**
 * POST /api/api-keys
 * Create a new API key
 */
apiKeysRouter.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, userId, permissions, rateLimit, expiresAt } = req.body;

    if (!name) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "name is required",
        },
      });
    }

    // Generate new API key
    const apiKey = await generateApiKey();
    const hashedKey = await hashApiKey(apiKey);

    // Create API key record
    const keyRecord = await prisma.apiKey.create({
      data: {
        key: hashedKey,
        name,
        userId: userId || null,
        permissions: permissions || null,
        rateLimit: rateLimit || null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        isActive: true,
      },
    });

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
  } catch (error: any) {
    console.error("Error creating API key:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create API key",
      },
    });
  }
});

/**
 * GET /api/api-keys
 * List all API keys (for the authenticated user)
 */
apiKeysRouter.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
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

    res.json({ data: keys });
  } catch (error: any) {
    console.error("Error fetching API keys:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch API keys",
      },
    });
  }
});

/**
 * GET /api/api-keys/:id
 * Get a specific API key
 */
apiKeysRouter.get("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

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
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "API key not found",
        },
      });
    }

    // Check if user has permission to view this key
    if (req.apiKey?.userId && key.userId !== req.apiKey.userId) {
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "You don't have permission to view this API key",
        },
      });
    }

    res.json({ data: key });
  } catch (error: any) {
    console.error("Error fetching API key:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch API key",
      },
    });
  }
});

/**
 * PUT /api/api-keys/:id
 * Update an API key
 */
apiKeysRouter.put("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, permissions, rateLimit, expiresAt, isActive } = req.body;

    const key = await prisma.apiKey.findUnique({
      where: { id },
    });

    if (!key) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "API key not found",
        },
      });
    }

    // Check permissions
    if (req.apiKey?.userId && key.userId !== req.apiKey.userId) {
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "You don't have permission to update this API key",
        },
      });
    }

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (permissions !== undefined) updateData.permissions = permissions;
    if (rateLimit !== undefined) updateData.rateLimit = rateLimit;
    if (expiresAt !== undefined) updateData.expiresAt = expiresAt ? new Date(expiresAt) : null;
    if (isActive !== undefined) updateData.isActive = isActive;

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

    res.json({ data: updated });
  } catch (error: any) {
    console.error("Error updating API key:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update API key",
      },
    });
  }
});

/**
 * DELETE /api/api-keys/:id
 * Delete (deactivate) an API key
 */
apiKeysRouter.delete("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const key = await prisma.apiKey.findUnique({
      where: { id },
    });

    if (!key) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "API key not found",
        },
      });
    }

    // Check permissions
    if (req.apiKey?.userId && key.userId !== req.apiKey.userId) {
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "You don't have permission to delete this API key",
        },
      });
    }

    // Deactivate instead of deleting (for audit trail)
    await prisma.apiKey.update({
      where: { id },
      data: { isActive: false },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting API key:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete API key",
      },
    });
  }
});










