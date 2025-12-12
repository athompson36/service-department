import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";

export const jobsRouter = Router();

/**
 * GET /api/jobs
 * List all jobs
 */
jobsRouter.get("/", async (_req: Request, res: Response) => {
  try {
    const jobs = await prisma.job.findMany({
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            primaryEmail: true,
          },
        },
        billingProfile: {
          select: {
            id: true,
            billingName: true,
            billingEmail: true,
          },
        },
        _count: {
          select: {
            materials: true,
            invoices: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json({ data: jobs });
  } catch (error: any) {
    console.error("Error fetching jobs:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch jobs",
      },
    });
  }
});

/**
 * GET /api/jobs/:id
 * Get a single job by ID
 */
jobsRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        customer: true,
        billingProfile: true,
        materials: {
          include: {
            part: true,
          },
        },
        invoices: true,
      },
    });

    if (!job) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Job not found",
        },
      });
    }

    res.json({ data: job });
  } catch (error: any) {
    console.error("Error fetching job:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch job",
      },
    });
  }
});

/**
 * POST /api/jobs
 * Create a new job
 * Creates a minimal job with contact + job site + billing info.
 * This is where the intake form would submit.
 */
jobsRouter.post("/", async (req: Request, res: Response) => {
  try {
    const {
      customerId,
      billingProfileId,
      contactName,
      contactPhone,
      contactEmail,
      jobSiteAddressLine1,
      jobSiteAddressLine2,
      city,
      state,
      postalCode,
      country,
      notes,
    } = req.body;

    // Basic validation
    if (!customerId) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "customerId is required",
        },
      });
    }

    if (!jobSiteAddressLine1 || !city || !state || !postalCode) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Job site address (line1, city, state, postalCode) is required",
        },
      });
    }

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

    // Verify billing profile if provided
    if (billingProfileId) {
      const billingProfile = await prisma.billingProfile.findUnique({
        where: { id: billingProfileId },
      });

      if (!billingProfile || billingProfile.customerId !== customerId) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Billing profile not found or does not belong to this customer",
          },
        });
      }
    }

    const job = await prisma.job.create({
      data: {
        customerId,
        billingProfileId: billingProfileId || null,
        contactName: contactName?.trim() || null,
        contactPhone: contactPhone?.trim() || null,
        contactEmail: contactEmail?.trim() || null,
        jobSiteAddressLine1: jobSiteAddressLine1.trim(),
        jobSiteAddressLine2: jobSiteAddressLine2?.trim() || null,
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
        country: country?.trim() || "USA",
        status: "lead",
        notes: notes?.trim() || null,
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
        billingProfile: true,
      },
    });

    res.status(201).json({ data: job });
  } catch (error: any) {
    console.error("Error creating job:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create job",
      },
    });
  }
});

/**
 * PUT /api/jobs/:id
 * Update a job
 */
jobsRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if job exists
    const existing = await prisma.job.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Job not found",
        },
      });
    }

    // Build update object (only include provided fields)
    const data: any = {};
    if (updateData.status !== undefined) data.status = updateData.status;
    if (updateData.contactName !== undefined) data.contactName = updateData.contactName?.trim() || null;
    if (updateData.contactPhone !== undefined) data.contactPhone = updateData.contactPhone?.trim() || null;
    if (updateData.contactEmail !== undefined) data.contactEmail = updateData.contactEmail?.trim() || null;
    if (updateData.jobSiteAddressLine1 !== undefined) data.jobSiteAddressLine1 = updateData.jobSiteAddressLine1.trim();
    if (updateData.jobSiteAddressLine2 !== undefined) data.jobSiteAddressLine2 = updateData.jobSiteAddressLine2?.trim() || null;
    if (updateData.city !== undefined) data.city = updateData.city.trim();
    if (updateData.state !== undefined) data.state = updateData.state.trim();
    if (updateData.postalCode !== undefined) data.postalCode = updateData.postalCode.trim();
    if (updateData.country !== undefined) data.country = updateData.country.trim();
    if (updateData.scheduledFor !== undefined) data.scheduledFor = updateData.scheduledFor ? new Date(updateData.scheduledFor) : null;
    if (updateData.notes !== undefined) data.notes = updateData.notes?.trim() || null;

    const job = await prisma.job.update({
      where: { id },
      data,
      include: {
        customer: {
          select: {
            id: true,
            name: true,
          },
        },
        billingProfile: true,
      },
    });

    res.json({ data: job });
  } catch (error: any) {
    console.error("Error updating job:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update job",
      },
    });
  }
});

/**
 * DELETE /api/jobs/:id
 * Delete a job
 */
jobsRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const job = await prisma.job.findUnique({
      where: { id },
    });

    if (!job) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Job not found",
        },
      });
    }

    await prisma.job.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting job:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete job",
      },
    });
  }
});

/**
 * POST /api/jobs/:id/materials
 * Attach materials used to a job.
 * This is the API that the "Materials Used" tab would call.
 * Note: This is a placeholder - full implementation will be in Phase 3
 */
jobsRouter.post("/:id/materials", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { materials } = req.body;

    // Verify job exists
    const job = await prisma.job.findUnique({
      where: { id },
    });

    if (!job) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Job not found",
        },
      });
    }

    // TODO: Phase 3 - Implement full materials tracking
    // For now, return a placeholder response
    res.json({
      data: {
        message: "Materials endpoint - full implementation in Phase 3",
        jobId: id,
        materials: materials || [],
      },
    });
  } catch (error: any) {
    console.error("Error adding materials to job:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to add materials to job",
      },
    });
  }
});
