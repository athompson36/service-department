import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { generateJobNumber, isValidStatusTransition, getValidNextStatuses } from "../services/jobService";
import { interpretJob } from "../services/openaiService";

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
            billingAddressLine1: true,
            city: true,
            state: true,
            postalCode: true,
          },
        },
        materials: {
          include: {
            part: {
              select: {
                id: true,
                name: true,
                partNumber: true,
                category: true,
                defaultUnit: true,
              },
            },
          },
        },
        invoices: {
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            total: true,
            dueDate: true,
            createdAt: true,
          },
        },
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

    // Include valid next statuses
    const validNextStatuses = getValidNextStatuses(job.status);

    res.json({
      data: {
        ...job,
        validNextStatuses,
      },
    });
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

    // Generate job number
    const jobNumber = await generateJobNumber();

    const job = await prisma.job.create({
      data: {
        jobNumber,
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
    
    // Validate status transition if status is being updated
    if (updateData.status !== undefined) {
      if (!isValidStatusTransition(existing.status, updateData.status)) {
        const validNext = getValidNextStatuses(existing.status);
        return res.status(400).json({
          error: {
            code: "INVALID_STATUS_TRANSITION",
            message: `Cannot transition from "${existing.status}" to "${updateData.status}". Valid next statuses: ${validNext.join(", ")}`,
            validNextStatuses: validNext,
          },
        });
      }
      data.status = updateData.status;
    }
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
 * GET /api/jobs/:id/materials
 * Get all materials used in a job with source breakdown
 */
jobsRouter.get("/:id/materials", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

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

    const materials = await prisma.jobMaterial.findMany({
      where: { jobId: id },
      include: {
        part: {
          select: {
            id: true,
            name: true,
            category: true,
            defaultUnit: true,
            partNumber: true,
          },
        },
        purchaseOrder: {
          select: {
            id: true,
            poNumber: true,
            supplier: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    // Calculate source breakdown
    const sourceBreakdown = {
      truckStock: materials.filter((m) => m.source === "TRUCK_STOCK").length,
      purchaseOrder: materials.filter((m) => m.source === "PURCHASE_ORDER").length,
      other: materials.filter((m) => m.source === "OTHER").length,
    };

    res.json({
      data: materials,
      summary: {
        total: materials.length,
        sourceBreakdown,
      },
    });
  } catch (error: any) {
    console.error("Error fetching job materials:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch job materials",
      },
    });
  }
});

/**
 * POST /api/jobs/:id/materials
 * Add materials used to a job.
 * Supports truck stock, purchase order, or other sources.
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

    // Validation
    if (!Array.isArray(materials) || materials.length === 0) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "materials must be a non-empty array",
        },
      });
    }

    // Validate each material
    for (const material of materials) {
      if (!material.partId) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Each material must have a partId",
          },
        });
      }

      if (!material.quantity || material.quantity <= 0) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Each material must have a quantity > 0",
          },
        });
      }

      // Verify part exists
      const part = await prisma.part.findUnique({
        where: { id: material.partId },
      });

      if (!part) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: `Part not found: ${material.partId}`,
          },
        });
      }

      // If source is PURCHASE_ORDER, verify PO exists
      if (material.source === "PURCHASE_ORDER" && material.purchaseOrderId) {
        const po = await prisma.purchaseOrder.findUnique({
          where: { id: material.purchaseOrderId },
        });

        if (!po) {
          return res.status(404).json({
            error: {
              code: "NOT_FOUND",
              message: `Purchase order not found: ${material.purchaseOrderId}`,
            },
          });
        }
      }
    }

    // Create materials
    const createdMaterials = await Promise.all(
      materials.map((material: any) =>
        prisma.jobMaterial.create({
          data: {
            jobId: id,
            partId: material.partId,
            quantity: parseFloat(material.quantity.toString()),
            unit: material.unit || undefined,
            unitCost: material.unitCost ? parseFloat(material.unitCost.toString()) : null,
            source: material.source || "TRUCK_STOCK",
            purchaseOrderId: material.purchaseOrderId || null,
            notes: material.notes?.trim() || null,
          },
          include: {
            part: {
              select: {
                id: true,
                name: true,
                category: true,
                defaultUnit: true,
              },
            },
          },
        })
      )
    );

    res.status(201).json({
      data: createdMaterials,
      message: `Added ${createdMaterials.length} material(s) to job`,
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

/**
 * POST /api/jobs/interpret
 * Interpret job notes and photos using AI
 */
jobsRouter.post("/interpret", async (req: Request, res: Response) => {
  try {
    const { notes, imageUrls } = req.body;

    if (!notes && (!imageUrls || imageUrls.length === 0)) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "notes or imageUrls are required",
        },
      });
    }

    const interpretation = await interpretJob({
      notes: notes || "",
      photoUrls: imageUrls || [],
    });

    res.json({ data: interpretation });
  } catch (error: any) {
    console.error("Error interpreting job:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to interpret job",
      },
    });
  }
});

/**
 * DELETE /api/jobs/:id/materials/:materialId
 * Remove a material from a job
 */
jobsRouter.delete("/:id/materials/:materialId", async (req: Request, res: Response) => {
  try {
    const { id, materialId } = req.params;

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

    // Verify material exists and belongs to this job
    const material = await prisma.jobMaterial.findUnique({
      where: { id: materialId },
    });

    if (!material) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Material not found",
        },
      });
    }

    if (material.jobId !== id) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Material does not belong to this job",
        },
      });
    }

    await prisma.jobMaterial.delete({
      where: { id: materialId },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting job material:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete job material",
      },
    });
  }
});
