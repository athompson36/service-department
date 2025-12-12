import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";

export const billingProfilesRouter = Router();

/**
 * GET /api/billing-profiles
 * List all billing profiles (optional: filter by customerId query param)
 */
billingProfilesRouter.get("/billing-profiles", async (req: Request, res: Response) => {
  try {
    const { customerId } = req.query;

    const where: any = {};
    if (customerId) {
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

    res.json({ data: billingProfiles });
  } catch (error: any) {
    console.error("Error fetching billing profiles:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch billing profiles",
      },
    });
  }
});

/**
 * GET /api/customers/:customerId/billing-profiles
 * List all billing profiles for a customer
 */
billingProfilesRouter.get("/customers/:customerId/billing-profiles", async (req: Request, res: Response) => {
  try {
    const { customerId } = req.params;

    // Verify customer exists
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Customer not found",
        },
      });
    }

    const billingProfiles = await prisma.billingProfile.findMany({
      where: { customerId },
      orderBy: [
        { isDefault: "desc" },
        { createdAt: "desc" },
      ],
    });

    res.json({ data: billingProfiles });
  } catch (error: any) {
    console.error("Error fetching billing profiles:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch billing profiles",
      },
    });
  }
});

/**
 * GET /api/billing-profiles/:id
 * Get a single billing profile by ID
 */
billingProfilesRouter.get("/billing-profiles/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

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
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Billing profile not found",
        },
      });
    }

    res.json({ data: billingProfile });
  } catch (error: any) {
    console.error("Error fetching billing profile:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch billing profile",
      },
    });
  }
});

/**
 * POST /api/customers/:customerId/billing-profiles
 * Create a new billing profile for a customer
 */
billingProfilesRouter.post("/customers/:customerId/billing-profiles", async (req: Request, res: Response) => {
  try {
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

    // Verify customer exists
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Customer not found",
        },
      });
    }

    // Validation
    if (!billingName || !billingAddressLine1 || !city || !state || !postalCode) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Billing name, address line1, city, state, and postal code are required",
        },
      });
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

    const billingProfile = await prisma.billingProfile.create({
      data: {
        customerId,
        label: label?.trim() || null,
        billingName: billingName.trim(),
        billingAddressLine1: billingAddressLine1.trim(),
        billingAddressLine2: billingAddressLine2?.trim() || null,
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
        country: country?.trim() || "USA",
        billingEmail: billingEmail?.trim() || null,
        billingPhone: billingPhone?.trim() || null,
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

    res.status(201).json({ data: billingProfile });
  } catch (error: any) {
    console.error("Error creating billing profile:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create billing profile",
      },
    });
  }
});

/**
 * PUT /api/billing-profiles/:id
 * Update a billing profile
 */
billingProfilesRouter.put("/billing-profiles/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if billing profile exists
    const existing = await prisma.billingProfile.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Billing profile not found",
        },
      });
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
    if (updateData.label !== undefined) data.label = updateData.label?.trim() || null;
    if (updateData.billingName !== undefined) data.billingName = updateData.billingName.trim();
    if (updateData.billingAddressLine1 !== undefined) data.billingAddressLine1 = updateData.billingAddressLine1.trim();
    if (updateData.billingAddressLine2 !== undefined) data.billingAddressLine2 = updateData.billingAddressLine2?.trim() || null;
    if (updateData.city !== undefined) data.city = updateData.city.trim();
    if (updateData.state !== undefined) data.state = updateData.state.trim();
    if (updateData.postalCode !== undefined) data.postalCode = updateData.postalCode.trim();
    if (updateData.country !== undefined) data.country = updateData.country.trim();
    if (updateData.billingEmail !== undefined) data.billingEmail = updateData.billingEmail?.trim() || null;
    if (updateData.billingPhone !== undefined) data.billingPhone = updateData.billingPhone?.trim() || null;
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

    res.json({ data: billingProfile });
  } catch (error: any) {
    console.error("Error updating billing profile:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update billing profile",
      },
    });
  }
});

/**
 * DELETE /api/billing-profiles/:id
 * Delete a billing profile
 */
billingProfilesRouter.delete("/billing-profiles/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const billingProfile = await prisma.billingProfile.findUnique({
      where: { id },
    });

    if (!billingProfile) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Billing profile not found",
        },
      });
    }

    await prisma.billingProfile.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting billing profile:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete billing profile",
      },
    });
  }
});

