import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { generateJobNumber, isValidStatusTransition, getValidNextStatuses } from "../services/jobService";
import { interpretJob } from "../services/openaiService";
import { validateJob, validateId, sanitizeString, validateEmail, validateUrl, validateAddress } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError, ConflictError } from "../utils/errors";
import { parsePaginationParams, createPaginatedResponse } from "../utils/pagination";
import { parseSearchParams, buildSearchWhere, buildSortOrder } from "../utils/search";
import { exportToCSV, exportToJSON, exportToExcel } from "../utils/export";

export const jobsRouter = Router();
const routeLogger = logger.withContext('JobsRoute');

/**
 * GET /api/jobs
 * List all jobs with pagination, search, and filtering
 */
jobsRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Fetching jobs list', { query: req.query });
  
  // Parse pagination
  const { skip, take, page, pageSize } = parsePaginationParams(req.query);
  
  // Parse search and filters
  const searchParams = parseSearchParams(req.query, ['jobNumber', 'notes']);
  const where: any = buildSearchWhere(searchParams, ['jobNumber', 'notes']);
  
  // Add status filter if provided
  if (req.query.status) {
    where.status = sanitizeString(req.query.status as string, 50);
  }
  
  // Add customerId filter if provided
  if (req.query.customerId) {
    if (!validateId(req.query.customerId as string)) {
      throw new ValidationError('Invalid customer ID format');
    }
    where.customerId = req.query.customerId as string;
  }
  
  const orderBy = buildSortOrder(searchParams.sortBy, searchParams.sortOrder, 'createdAt');

  // Get total count for pagination
  const total = await prisma.job.count({ where });

  // Fetch jobs
  const jobs = await prisma.job.findMany({
    where,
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
    orderBy,
    skip,
    take,
  });

  routeLogger.info(`Fetched ${jobs.length} jobs (page ${page})`);
  res.json(createPaginatedResponse(jobs, page, pageSize, total));
}));

/**
 * GET /api/jobs/:id
 * Get a single job by ID
 */
jobsRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching job: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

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
    throw new NotFoundError('Job', id);
  }

  // Include valid next statuses
  const validNextStatuses = getValidNextStatuses(job.status);

  routeLogger.info(`Fetched job: ${id}`);
  res.json({
    data: {
      ...job,
      validNextStatuses,
    },
  });
}));

/**
 * POST /api/jobs
 * Create a new job
 * Creates a minimal job with contact + job site + billing info.
 * This is where the intake form would submit.
 */
jobsRouter.post("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug('Creating new job', { body: req.body });

  // Validate input
  const validation = validateJob(req.body);
  if (!validation.isValid) {
    throw new ValidationError('Validation failed', validation.errors);
  }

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

  // Verify customer exists
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    throw new NotFoundError('Customer', customerId);
  }

  // Verify billing profile if provided
  if (billingProfileId) {
    const billingProfile = await prisma.billingProfile.findUnique({
      where: { id: billingProfileId },
    });

    if (!billingProfile || billingProfile.customerId !== customerId) {
      throw new NotFoundError('Billing profile', billingProfileId);
    }
  }

  // Generate job number
  const jobNumber = await generateJobNumber();

  // Sanitize inputs
  const job = await prisma.job.create({
    data: {
      jobNumber,
      customerId,
      billingProfileId: billingProfileId || null,
      contactName: contactName ? sanitizeString(contactName, 255) : null,
      contactPhone: contactPhone ? sanitizeString(contactPhone, 50) : null,
      contactEmail: contactEmail ? sanitizeString(contactEmail, 255) : null,
      jobSiteAddressLine1: sanitizeString(jobSiteAddressLine1, 255),
      jobSiteAddressLine2: jobSiteAddressLine2 ? sanitizeString(jobSiteAddressLine2, 255) : null,
      city: sanitizeString(city, 100),
      state: sanitizeString(state, 2).toUpperCase(),
      postalCode: sanitizeString(postalCode, 10),
      country: country ? sanitizeString(country, 50) : "USA",
      status: "lead",
      notes: notes ? sanitizeString(notes, 5000) : null,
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

  routeLogger.info(`Created job: ${job.id} (${job.jobNumber})`);
  res.status(201).json({ data: job });
}));

/**
 * PATCH /api/jobs/:id/status
 * Update a job's status with transition validation
 */
jobsRouter.patch("/:id/status", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }
  if (!status || typeof status !== 'string') {
    throw new ValidationError('Status is required');
  }

  const existing = await prisma.job.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Job', id);
  }

  if (!isValidStatusTransition(existing.status, status)) {
    const validNext = getValidNextStatuses(existing.status);
    throw new ValidationError(
      `Cannot transition from "${existing.status}" to "${status}". Valid next statuses: ${validNext.join(", ")}`,
      { validNextStatuses: validNext }
    );
  }

  const updated = await prisma.job.update({
    where: { id },
    data: { status },
    include: {
      customer: {
        select: { id: true, name: true, phone: true },
      },
      billingProfile: true,
    },
  });

  routeLogger.info(`Updated job status: ${id} -> ${status}`);
  res.json({ data: updated });
}));

/**
 * PUT /api/jobs/:id
 * Update a job
 */
jobsRouter.put("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const updateData = req.body;
  
  routeLogger.debug(`Updating job: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  // Check if job exists
  const existing = await prisma.job.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError('Job', id);
  }

  // Build update object (only include provided fields)
  const data: any = {};
  
  // Validate status transition if status is being updated
  if (updateData.status !== undefined) {
    if (!isValidStatusTransition(existing.status, updateData.status)) {
      const validNext = getValidNextStatuses(existing.status);
      throw new ValidationError(
        `Cannot transition from "${existing.status}" to "${updateData.status}". Valid next statuses: ${validNext.join(", ")}`,
        { validNextStatuses: validNext }
      );
    }
    data.status = updateData.status;
  }

  // Handle labor rate updates
  if (updateData.laborRate !== undefined) {
    const laborRate = parseFloat(updateData.laborRate);
    if (isNaN(laborRate) || laborRate < 0) {
      throw new ValidationError('Labor rate must be a positive number');
    }
    data.laborRate = laborRate;
  }

  if (updateData.laborRateOverride !== undefined) {
    data.laborRateOverride = Boolean(updateData.laborRateOverride);
  }
  
  // Sanitize and validate address fields if being updated
  if (updateData.jobSiteAddressLine1 !== undefined || updateData.city !== undefined || 
      updateData.state !== undefined || updateData.postalCode !== undefined) {
    const addressData = {
      line1: updateData.jobSiteAddressLine1 || existing.jobSiteAddressLine1,
      city: updateData.city || existing.city,
      state: updateData.state || existing.state,
      postalCode: updateData.postalCode || existing.postalCode,
    };
    const addressValidation = validateAddress(addressData);
    if (!addressValidation.isValid) {
      throw new ValidationError('Address validation failed', addressValidation.errors);
    }
  }
  
  if (updateData.contactName !== undefined) data.contactName = updateData.contactName ? sanitizeString(updateData.contactName, 255) : null;
  if (updateData.contactPhone !== undefined) data.contactPhone = updateData.contactPhone ? sanitizeString(updateData.contactPhone, 50) : null;
  if (updateData.contactEmail !== undefined) {
    if (updateData.contactEmail && !validateEmail(updateData.contactEmail)) {
      throw new ValidationError('Invalid contact email format');
    }
    data.contactEmail = updateData.contactEmail ? sanitizeString(updateData.contactEmail, 255) : null;
  }
  if (updateData.jobSiteAddressLine1 !== undefined) data.jobSiteAddressLine1 = sanitizeString(updateData.jobSiteAddressLine1, 255);
  if (updateData.jobSiteAddressLine2 !== undefined) data.jobSiteAddressLine2 = updateData.jobSiteAddressLine2 ? sanitizeString(updateData.jobSiteAddressLine2, 255) : null;
  if (updateData.city !== undefined) data.city = sanitizeString(updateData.city, 100);
  if (updateData.state !== undefined) data.state = sanitizeString(updateData.state, 2).toUpperCase();
  if (updateData.postalCode !== undefined) data.postalCode = sanitizeString(updateData.postalCode, 10);
  if (updateData.country !== undefined) data.country = sanitizeString(updateData.country, 50);
  if (updateData.scheduledFor !== undefined) data.scheduledFor = updateData.scheduledFor ? new Date(updateData.scheduledFor) : null;
  if (updateData.notes !== undefined) data.notes = updateData.notes ? sanitizeString(updateData.notes, 5000) : null;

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

  routeLogger.info(`Updated job: ${id}`);
  res.json({ data: job });
}));

/**
 * DELETE /api/jobs/:id
 * Delete a job
 */
jobsRouter.delete("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Deleting job: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  const job = await prisma.job.findUnique({
    where: { id },
  });

  if (!job) {
    throw new NotFoundError('Job', id);
  }

  await prisma.job.delete({
    where: { id },
  });

  routeLogger.info(`Deleted job: ${id}`);
  res.status(204).send();
}));

/**
 * GET /api/jobs/:id/materials
 * Get all materials used in a job with source breakdown
 */
jobsRouter.get("/:id/materials", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching materials for job: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  // Verify job exists
  const job = await prisma.job.findUnique({
    where: { id },
  });

  if (!job) {
    throw new NotFoundError('Job', id);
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
    truckStock: materials.filter((m: any) => m.source === "TRUCK_STOCK").length,
    purchaseOrder: materials.filter((m: any) => m.source === "PURCHASE_ORDER").length,
    other: materials.filter((m: any) => m.source === "OTHER").length,
  };

  routeLogger.info(`Fetched ${materials.length} materials for job: ${id}`);
  res.json({
    data: materials,
    summary: {
      total: materials.length,
      sourceBreakdown,
    },
  });
}));

/**
 * POST /api/jobs/:id/materials
 * Add materials used to a job.
 * Supports truck stock, purchase order, or other sources.
 */
jobsRouter.post("/:id/materials", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { materials } = req.body;
  
  routeLogger.debug(`Adding materials to job: ${id}`, { materialCount: materials?.length });

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }

  // Verify job exists
  const job = await prisma.job.findUnique({
    where: { id },
  });

  if (!job) {
    throw new NotFoundError('Job', id);
  }

  // Validation
  if (!Array.isArray(materials) || materials.length === 0) {
    throw new ValidationError('materials must be a non-empty array');
  }

  // Validate each material
  for (const material of materials) {
    if (!material.partId) {
      throw new ValidationError('Each material must have a partId');
    }

    if (!validateId(material.partId)) {
      throw new ValidationError(`Invalid partId format: ${material.partId}`);
    }

    if (!material.quantity || material.quantity <= 0) {
      throw new ValidationError('Each material must have a quantity > 0');
    }

    // Verify part exists
    const part = await prisma.part.findUnique({
      where: { id: material.partId },
    });

    if (!part) {
      throw new NotFoundError('Part', material.partId);
    }

    // If source is PURCHASE_ORDER, verify PO exists
    if (material.source === "PURCHASE_ORDER" && material.purchaseOrderId) {
      if (!validateId(material.purchaseOrderId)) {
        throw new ValidationError(`Invalid purchaseOrderId format: ${material.purchaseOrderId}`);
      }
      
      const po = await prisma.purchaseOrder.findUnique({
        where: { id: material.purchaseOrderId },
      });

      if (!po) {
        throw new NotFoundError('Purchase order', material.purchaseOrderId);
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
          notes: material.notes ? sanitizeString(material.notes, 1000) : null,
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

  routeLogger.info(`Added ${createdMaterials.length} materials to job: ${id}`);
  res.status(201).json({
    data: createdMaterials,
    message: `Added ${createdMaterials.length} material(s) to job`,
  });
}));

/**
 * POST /api/jobs/interpret
 * Interpret job notes and photos using AI
 */
jobsRouter.post("/interpret", asyncHandler(async (req: Request, res: Response) => {
  const { notes, imageUrls } = req.body;
  
  routeLogger.debug('Interpreting job', { hasNotes: !!notes, imageCount: imageUrls?.length });

  if (!notes && (!imageUrls || imageUrls.length === 0)) {
    throw new ValidationError('notes or imageUrls are required');
  }

  // Validate imageUrls if provided
  if (imageUrls && Array.isArray(imageUrls)) {
    for (const url of imageUrls) {
      if (typeof url !== 'string' || !validateUrl(url)) {
        throw new ValidationError(`Invalid image URL: ${url}`);
      }
    }
  }

  const interpretation = await interpretJob({
    notes: notes || "",
    photoUrls: imageUrls || [],
  });

  routeLogger.info('Job interpretation completed');
  res.json({ data: interpretation });
}));

/**
 * DELETE /api/jobs/:id/materials/:materialId
 * Remove a material from a job
 */
jobsRouter.delete("/:id/materials/:materialId", asyncHandler(async (req: Request, res: Response) => {
  const { id, materialId } = req.params;
  
  routeLogger.debug(`Deleting material ${materialId} from job ${id}`);

  // Validate ID formats
  if (!validateId(id)) {
    throw new ValidationError('Invalid job ID format');
  }
  if (!validateId(materialId)) {
    throw new ValidationError('Invalid material ID format');
  }

  // Verify job exists
  const job = await prisma.job.findUnique({
    where: { id },
  });

  if (!job) {
    throw new NotFoundError('Job', id);
  }

  // Verify material exists and belongs to this job
  const material = await prisma.jobMaterial.findUnique({
    where: { id: materialId },
  });

  if (!material) {
    throw new NotFoundError('Material', materialId);
  }

  if (material.jobId !== id) {
    throw new ValidationError('Material does not belong to this job');
  }

  await prisma.jobMaterial.delete({
    where: { id: materialId },
  });

  routeLogger.info(`Deleted material ${materialId} from job ${id}`);
  res.status(204).send();
}));

/**
 * POST /api/jobs/bulk-update
 * Bulk update multiple jobs
 */
jobsRouter.post("/bulk-update", asyncHandler(async (req: Request, res: Response) => {
  const { ids, data } = req.body;

  routeLogger.debug('Bulk updating jobs', { count: ids?.length });

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('ids must be a non-empty array');
  }

  if (!data || typeof data !== 'object') {
    throw new ValidationError('data must be an object');
  }

  // Validate all IDs
  for (const id of ids) {
    if (!validateId(id)) {
      throw new ValidationError(`Invalid job ID: ${id}`);
    }
  }

  // Build update data (only include provided fields)
  const updateData: any = {};
  if (data.status !== undefined) {
    updateData.status = sanitizeString(data.status, 50);
  }
  if (data.notes !== undefined) {
    updateData.notes = data.notes ? sanitizeString(data.notes, 10000) : null;
  }
  if (data.scheduledFor !== undefined) {
    updateData.scheduledFor = data.scheduledFor ? new Date(data.scheduledFor) : null;
  }

  // Perform bulk update
  const result = await prisma.job.updateMany({
    where: {
      id: { in: ids },
    },
    data: updateData,
  });

  routeLogger.info(`Bulk updated ${result.count} jobs`);
  res.json({
    data: {
      updated: result.count,
      ids,
    },
  });
}));

/**
 * POST /api/jobs/bulk-delete
 * Bulk delete multiple jobs
 */
jobsRouter.post("/bulk-delete", asyncHandler(async (req: Request, res: Response) => {
  const { ids } = req.body;

  routeLogger.debug('Bulk deleting jobs', { count: ids?.length });

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ValidationError('ids must be a non-empty array');
  }

  // Validate all IDs
  for (const id of ids) {
    if (!validateId(id)) {
      throw new ValidationError(`Invalid job ID: ${id}`);
    }
  }

  // Perform bulk delete
  const result = await prisma.job.deleteMany({
    where: {
      id: { in: ids },
    },
  });

  routeLogger.info(`Bulk deleted ${result.count} jobs`);
  res.json({
    data: {
      deleted: result.count,
      ids,
    },
  });
}));

/**
 * GET /api/jobs/export
 * Export jobs to CSV, JSON, or Excel
 */
jobsRouter.get("/export", asyncHandler(async (req: Request, res: Response) => {
  const { format = 'csv' } = req.query;
  const filename = `jobs-${new Date().toISOString().split('T')[0]}`;

  routeLogger.debug('Exporting jobs', { format });

  // Parse search and filters
  const searchParams = parseSearchParams(req.query, ['jobNumber', 'notes']);
  const where: any = buildSearchWhere(searchParams, ['jobNumber', 'notes']);
  
  if (req.query.status) {
    where.status = sanitizeString(req.query.status as string, 50);
  }
  if (req.query.customerId) {
    if (validateId(req.query.customerId as string)) {
      where.customerId = req.query.customerId as string;
    }
  }

  const orderBy = buildSortOrder(searchParams.sortBy, searchParams.sortOrder, 'createdAt');

  // Fetch all matching jobs
  const jobs = await prisma.job.findMany({
    where,
    include: {
      customer: {
        select: {
          name: true,
          primaryEmail: true,
          phone: true,
        },
      },
      _count: {
        select: {
          materials: true,
          invoices: true,
        },
      },
    },
    orderBy,
  });

  // Flatten data for export
  const exportData = jobs.map((job: any) => ({
    id: job.id,
    jobNumber: job.jobNumber || '',
    customerName: job.customer.name,
    customerEmail: job.customer.primaryEmail || '',
    customerPhone: job.customer.phone || '',
    status: job.status,
    jobSiteAddress: `${job.jobSiteAddressLine1}, ${job.city}, ${job.state} ${job.postalCode}`,
    scheduledFor: job.scheduledFor?.toISOString() || '',
    materialCount: job._count.materials,
    invoiceCount: job._count.invoices,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  }));

  // Export based on format
  switch (format) {
    case 'csv':
      exportToCSV(res, exportData, filename, Object.keys(exportData[0] || {}));
      break;
    case 'json':
      exportToJSON(res, exportData, filename);
      break;
    case 'excel':
    case 'xlsx':
      await exportToExcel(res, exportData, filename, Object.keys(exportData[0] || {}));
      break;
    default:
      throw new ValidationError(`Unsupported export format: ${format}. Supported: csv, json, excel`);
  }

  routeLogger.info(`Exported ${exportData.length} jobs as ${format}`);
}));
