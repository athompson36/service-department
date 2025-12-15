import { Router, Request, Response, NextFunction } from "express";
import prisma from "../lib/prisma";
import { authenticateApiKey } from "../middleware/auth";
import { requireAdmin } from "../middleware/authorization";
import { AuthenticatedRequest } from "../middleware/auth";
import { generateApiKey, hashApiKey } from "../middleware/auth";

export const usersRouter = Router();

// /me endpoint should be accessible to any authenticated user (staff or admin)
// Apply authentication middleware to /me route specifically
usersRouter.use("/me", authenticateApiKey);
usersRouter.get("/me", async (req: AuthenticatedRequest, res: Response) => {
  console.log('[DEBUG] ========================================');
  console.log('[DEBUG] /me route handler called');
  console.log('[DEBUG] req.user:', req.user ? { id: req.user.id, email: req.user.email } : 'null');
  console.log('[DEBUG] req.apiKey:', req.apiKey ? { id: req.apiKey.id, userId: req.apiKey.userId } : 'null');
  console.log('[DEBUG] req.path:', req.path);
  console.log('[DEBUG] req.url:', req.url);
  console.log('[DEBUG] req.originalUrl:', req.originalUrl);
  
  try {
    if (!req.user) {
      console.log('[DEBUG] No user found, returning 401');
      if (!res.headersSent) {
        return res.status(401).json({
          error: {
            code: "UNAUTHORIZED",
            message: "Not authenticated",
          },
        });
      }
      return;
    }

    // First, try to get user with all fields (including employee fields if they exist)
    // If that fails due to missing columns, fall back to basic fields only
    let user;
    try {
      user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
          // Employee fields (may not exist in all databases)
          employeeId: true,
          hireDate: true,
          terminationDate: true,
          hourlyRate: true,
          salary: true,
          payType: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          postalCode: true,
          emergencyContactName: true,
          emergencyContactPhone: true,
          quickbooksEmployeeId: true,
          quickbooksSyncStatus: true,
          quickbooksSyncedAt: true,
          payrollJson: true,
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
    } catch (schemaError: any) {
      // If employee fields don't exist, query with only basic fields
      if (schemaError.code === 'P2022' || schemaError.message?.includes('Column')) {
        console.log('[DEBUG] Employee fields not found, using basic fields only');
        user = await prisma.user.findUnique({
          where: { id: req.user.id },
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            role: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
            updatedAt: true,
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
      } else {
        throw schemaError;
      }
    }

    // Convert Decimal fields to numbers for JSON serialization (if they exist)
    const userData = user ? {
      ...user,
      hourlyRate: (user as any).hourlyRate ? Number((user as any).hourlyRate) : null,
      salary: (user as any).salary ? Number((user as any).salary) : null,
    } : null;

    if (!userData) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "User not found",
        },
      });
    }

    console.log('[DEBUG] Sending response with user data');
    if (!res.headersSent) {
      res.json({ data: userData });
      console.log('[DEBUG] Response sent successfully');
    } else {
      console.error('[DEBUG] WARNING: Response already sent!');
    }
  } catch (error: any) {
    console.error('[DEBUG] ========================================');
    console.error("Error fetching current user:", error);
    console.error("Error type:", error.constructor.name);
    console.error("Error stack:", error.stack);
    console.error("Error message:", error.message);
    if (error.code) {
      console.error("Error code:", error.code);
    }
    console.error('[DEBUG] ========================================');
    
    if (!res.headersSent) {
      res.status(500).json({
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to fetch user",
          details: process.env.NODE_ENV === 'development' ? error.message : undefined,
        },
      });
    } else {
      console.error('[DEBUG] WARNING: Cannot send error response - headers already sent');
    }
  }
});

// All other routes require authentication and admin role
usersRouter.use(authenticateApiKey);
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


