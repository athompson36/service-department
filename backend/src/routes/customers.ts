import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";

export const customersRouter = Router();

/**
 * GET /api/customers
 * List all customers
 */
customersRouter.get("/", async (_req: Request, res: Response) => {
  try {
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

    res.json({
      data: customers,
    });
  } catch (error: any) {
    console.error("Error fetching customers:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch customers",
      },
    });
  }
});

/**
 * GET /api/customers/:id
 * Get a single customer by ID
 */
customersRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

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
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Customer not found",
        },
      });
    }

    res.json({ data: customer });
  } catch (error: any) {
    console.error("Error fetching customer:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch customer",
      },
    });
  }
});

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
customersRouter.post("/", async (req: Request, res: Response) => {
  try {
    const { name, phone, primaryEmail, notes } = req.body;

    // Basic validation
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Customer name is required",
        },
      });
    }

    const customer = await prisma.customer.create({
      data: {
        name: name.trim(),
        phone: phone?.trim() || null,
        primaryEmail: primaryEmail?.trim() || null,
        notes: notes?.trim() || null,
      },
      include: {
        billingProfiles: true,
      },
    });

    res.status(201).json({ data: customer });
  } catch (error: any) {
    console.error("Error creating customer:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create customer",
      },
    });
  }
});

/**
 * PUT /api/customers/:id
 * Update a customer
 */
customersRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, phone, primaryEmail, notes } = req.body;

    // Check if customer exists
    const existing = await prisma.customer.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Customer not found",
        },
      });
    }

    // Validation
    if (name !== undefined && (typeof name !== "string" || name.trim().length === 0)) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Customer name cannot be empty",
        },
      });
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(phone !== undefined && { phone: phone?.trim() || null }),
        ...(primaryEmail !== undefined && { primaryEmail: primaryEmail?.trim() || null }),
        ...(notes !== undefined && { notes: notes?.trim() || null }),
      },
      include: {
        billingProfiles: true,
      },
    });

    res.json({ data: customer });
  } catch (error: any) {
    console.error("Error updating customer:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update customer",
      },
    });
  }
});

/**
 * DELETE /api/customers/:id
 * Delete a customer
 */
customersRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id },
    });

    if (!customer) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Customer not found",
        },
      });
    }

    await prisma.customer.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting customer:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete customer",
      },
    });
  }
});
