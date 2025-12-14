import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { authenticateApiKey } from "../middleware/auth";
import { requireAdmin } from "../middleware/authorization";
import { AuthenticatedRequest } from "../middleware/auth";
import { generateApiKey, hashApiKey } from "../middleware/auth";

export const usersRouter = Router();

// All user management routes require authentication
usersRouter.use(authenticateApiKey);

// /me endpoint should be accessible to any authenticated user (staff or admin)
// Other routes require admin role
usersRouter.get("/me", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Not authenticated",
        },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            rateLimit: true,
            lastUsedAt: true,
            expiresAt: true,
            isActive: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "User not found",
        },
      });
    }

    res.json({ data: user });
  } catch (error: any) {
    console.error("Error fetching current user:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch user",
      },
    });
  }
});

// All other routes require admin role
usersRouter.use(requireAdmin);

/**
 * POST /api/users
 * Create a new user
 */
usersRouter.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { email, name, phone, role } = req.body;

    if (!email || !name) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "email and name are required",
        },
      });
    }

    if (role && !['admin', 'staff'].includes(role)) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "role must be 'admin' or 'staff'",
        },
      });
    }

    // Generate API key for the user
    const apiKey = await generateApiKey();
    const hashedKey = await hashApiKey(apiKey);

    // Create API key record
    const keyRecord = await prisma.apiKey.create({
      data: {
        key: hashedKey,
        name: `${name}'s API Key`,
        rateLimit: 1000,
        isActive: true,
      },
    });

    // Create user with linked API key
    const user = await prisma.user.create({
      data: {
        email,
        name,
        phone: phone || null,
        role: role || 'staff',
        apiKeyId: keyRecord.id,
        isActive: true,
      },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            rateLimit: true,
            lastUsedAt: true,
            expiresAt: true,
            isActive: true,
          },
        },
      },
    });

    res.status(201).json({
      data: {
        ...user,
        apiKey: apiKey, // Only returned on creation
      },
      message: "User created successfully. Save the API key securely - it will not be shown again.",
    });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({
        error: {
          code: "DUPLICATE_ENTRY",
          message: "A user with this email already exists",
        },
      });
    }
    console.error("Error creating user:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create user",
      },
    });
  }
});

/**
 * GET /api/users
 * List all users
 */
usersRouter.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            rateLimit: true,
            lastUsedAt: true,
            expiresAt: true,
            isActive: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    res.json({ data: users });
  } catch (error: any) {
    console.error("Error fetching users:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch users",
      },
    });
  }
});

/**
 * GET /api/users/me
 * Get current authenticated user (must be before /:id route)
 */
usersRouter.get("/me", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Not authenticated",
        },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            rateLimit: true,
            lastUsedAt: true,
            expiresAt: true,
            isActive: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "User not found",
        },
      });
    }

    res.json({ data: user });
  } catch (error: any) {
    console.error("Error fetching current user:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch user",
      },
    });
  }
});

/**
 * GET /api/users/:id
 * Get a specific user
 */
usersRouter.get("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            rateLimit: true,
            lastUsedAt: true,
            expiresAt: true,
            isActive: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "User not found",
        },
      });
    }

    res.json({ data: user });
  } catch (error: any) {
    console.error("Error fetching user:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch user",
      },
    });
  }
});

/**
 * PUT /api/users/:id
 * Update a user
 */
usersRouter.put("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, phone, role, isActive } = req.body;

    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "User not found",
        },
      });
    }

    // Prevent non-admins from changing roles
    if (role && req.user?.role !== 'admin') {
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "Only admins can change user roles",
        },
      });
    }

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (role !== undefined) {
      if (!['admin', 'staff'].includes(role)) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "role must be 'admin' or 'staff'",
          },
        });
      }
      updateData.role = role;
    }
    if (isActive !== undefined) updateData.isActive = isActive;

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            rateLimit: true,
            lastUsedAt: true,
            expiresAt: true,
            isActive: true,
          },
        },
      },
    });

    res.json({ data: updated });
  } catch (error: any) {
    console.error("Error updating user:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update user",
      },
    });
  }
});


