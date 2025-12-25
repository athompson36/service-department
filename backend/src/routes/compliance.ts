import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import {
  calculateReminders,
  getUpcomingComplianceItems,
  getComplianceItemsByType,
  addAttachmentToComplianceItem,
  removeAttachmentFromComplianceItem,
} from "../services/complianceService";
import { Prisma } from "@prisma/client";
import { authenticateApiKey } from "../middleware/auth";
import { asyncHandler, ValidationError } from "../utils/errors";
import { logger } from "../utils/logger";
import { sanitizeString } from "../utils/validation";

export const complianceRouter = Router();
const routeLogger = logger.withContext('ComplianceRoute');

// Apply authentication to all compliance routes (sensitive compliance data)
complianceRouter.use(authenticateApiKey);

/**
 * GET /api/compliance
 * List all compliance items
 */
complianceRouter.get("/", asyncHandler(async (req: Request, res: Response) => {
  const { type, includeExpired } = req.query;
  
  routeLogger.debug('Fetching compliance items', { type, includeExpired });

  const where: any = {};
  if (type) {
    const sanitizedType = sanitizeString(type as string, 100);
    where.type = sanitizedType;
  }
  if (includeExpired !== "true") {
    where.expiresOn = {
      gte: new Date(),
    };
  }

  const items = await prisma.complianceItem.findMany({
    where,
    orderBy: {
      expiresOn: "asc",
    },
  });

  routeLogger.info(`Fetched ${items.length} compliance items`);
  res.json({ data: items });
}));

/**
 * GET /api/compliance/items
 * List all compliance items (alias for /compliance)
 */
complianceRouter.get("/items", asyncHandler(async (req: Request, res: Response) => {
  const { type, includeExpired } = req.query;
  
  routeLogger.debug('Fetching compliance items', { type, includeExpired });

  const where: any = {};
  if (type) {
    const sanitizedType = sanitizeString(type as string, 100);
    where.type = sanitizedType;
  }
  if (includeExpired !== "true") {
    where.expiresOn = {
      gte: new Date(),
    };
  }

  const items = await prisma.complianceItem.findMany({
    where,
    orderBy: {
      expiresOn: "asc",
    },
  });

  routeLogger.info(`Fetched ${items.length} compliance items`);
  res.json({ data: items });
}));

/**
 * GET /api/compliance/upcoming
 * Get upcoming compliance items with reminders
 */
complianceRouter.get("/upcoming", asyncHandler(async (req: Request, res: Response) => {
  const { daysAhead, reminderDays } = req.query;
  
  routeLogger.debug('Fetching upcoming compliance items', { daysAhead, reminderDays });
  
  const daysAheadNum = daysAhead ? parseInt(daysAhead as string) : 90;
  if (isNaN(daysAheadNum) || daysAheadNum < 0) {
    throw new ValidationError('daysAhead must be a non-negative number');
  }
  
  let reminderDaysArray = undefined;
  if (reminderDays) {
    try {
      reminderDaysArray = JSON.parse(reminderDays as string);
      if (!Array.isArray(reminderDaysArray)) {
        throw new ValidationError('reminderDays must be a JSON array');
      }
    } catch (error) {
      throw new ValidationError('Invalid reminderDays JSON format');
    }
  }

  const upcoming = await getUpcomingComplianceItems(daysAheadNum);
  
  // If custom reminder days provided, recalculate
  const reminders = reminderDaysArray
    ? await calculateReminders(reminderDaysArray)
    : await calculateReminders();

  // Merge reminder data with upcoming items
  const itemsWithReminders = upcoming.map(item => {
    const reminder = reminders.find(r => r.item.id === item.item.id);
    return reminder || item;
  });

  routeLogger.info(`Fetched ${itemsWithReminders.length} upcoming compliance items`);
  res.json({
    data: itemsWithReminders,
    summary: {
      count: itemsWithReminders.length,
      critical: itemsWithReminders.filter(i => i.reminderLevel === 'critical').length,
      warning: itemsWithReminders.filter(i => i.reminderLevel === 'warning').length,
      info: itemsWithReminders.filter(i => i.reminderLevel === 'info').length,
    },
  });
}));

/**
 * GET /api/compliance/reminders
 * Get all compliance reminders
 */
complianceRouter.get("/reminders", asyncHandler(async (req: Request, res: Response) => {
  const { reminderDays } = req.query;
  
  routeLogger.debug('Calculating compliance reminders', { reminderDays });
  
  let reminderDaysArray = undefined;
  if (reminderDays) {
    try {
      reminderDaysArray = JSON.parse(reminderDays as string);
      if (!Array.isArray(reminderDaysArray)) {
        throw new ValidationError('reminderDays must be a JSON array');
      }
    } catch (error) {
      throw new ValidationError('Invalid reminderDays JSON format');
    }
  }

  const reminders = reminderDaysArray
    ? await calculateReminders(reminderDaysArray)
    : await calculateReminders();

  routeLogger.info(`Calculated ${reminders.length} compliance reminders`);
  res.json({
    data: reminders,
    summary: {
      total: reminders.length,
      critical: reminders.filter(r => r.reminderLevel === 'critical').length,
      warning: reminders.filter(r => r.reminderLevel === 'warning').length,
      info: reminders.filter(r => r.reminderLevel === 'info').length,
    },
  });
}));

/**
 * GET /api/compliance/types
 * Get all compliance item types
 */
complianceRouter.get("/types", async (req: Request, res: Response) => {
  try {
    const types = await prisma.complianceItem.findMany({
      select: {
        type: true,
      },
      distinct: ['type'],
    });

    res.json({
      data: types.map((t: any) => t.type),
    });
  } catch (error: any) {
    console.error("Error fetching compliance types:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch compliance types",
      },
    });
  }
});

/**
 * GET /api/compliance/type/:type
 * Get compliance items by type
 */
complianceRouter.get("/type/:type", async (req: Request, res: Response) => {
  try {
    const { type } = req.params;
    const items = await getComplianceItemsByType(type);

    res.json({ data: items });
  } catch (error: any) {
    console.error("Error fetching compliance items by type:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch compliance items by type",
      },
    });
  }
});

/**
 * GET /api/compliance/:id
 * Get a specific compliance item
 */
complianceRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const item = await prisma.complianceItem.findUnique({
      where: { id },
    });

    if (!item) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Compliance item not found",
        },
      });
    }

    res.json({ data: item });
  } catch (error: any) {
    console.error("Error fetching compliance item:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch compliance item",
      },
    });
  }
});

/**
 * POST /api/compliance
 * Create a new compliance item
 */
complianceRouter.post("/", async (req: Request, res: Response) => {
  try {
    const {
      type,
      entityName,
      identifier,
      expiresOn,
      reminderDaysBefore,
      attachmentsJson,
      notes,
    } = req.body;

    if (!type || !entityName || !identifier || !expiresOn) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "type, entityName, identifier, and expiresOn are required",
        },
      });
    }

    const item = await prisma.complianceItem.create({
      data: {
        type,
        entityName,
        identifier,
        expiresOn: new Date(expiresOn),
        reminderDaysBefore: reminderDaysBefore
          ? (reminderDaysBefore as Prisma.InputJsonValue)
          : { daysBefore: [90, 60, 30] },
        attachmentsJson: attachmentsJson
          ? (attachmentsJson as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        notes: notes || null,
      },
    });

    res.status(201).json({ data: item });
  } catch (error: any) {
    console.error("Error creating compliance item:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create compliance item",
      },
    });
  }
});

/**
 * PUT /api/compliance/:id
 * Update a compliance item
 */
complianceRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      type,
      entityName,
      identifier,
      expiresOn,
      reminderDaysBefore,
      attachmentsJson,
      notes,
    } = req.body;

    const item = await prisma.complianceItem.findUnique({
      where: { id },
    });

    if (!item) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Compliance item not found",
        },
      });
    }

    const updateData: any = {};
    if (type !== undefined) updateData.type = type;
    if (entityName !== undefined) updateData.entityName = entityName;
    if (identifier !== undefined) updateData.identifier = identifier;
    if (expiresOn !== undefined) updateData.expiresOn = new Date(expiresOn);
    if (reminderDaysBefore !== undefined)
      updateData.reminderDaysBefore = reminderDaysBefore as Prisma.InputJsonValue;
    if (attachmentsJson !== undefined)
      updateData.attachmentsJson = attachmentsJson
        ? (attachmentsJson as Prisma.InputJsonValue)
        : Prisma.JsonNull;
    if (notes !== undefined) updateData.notes = notes || null;

    const updated = await prisma.complianceItem.update({
      where: { id },
      data: updateData,
    });

    res.json({ data: updated });
  } catch (error: any) {
    console.error("Error updating compliance item:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update compliance item",
      },
    });
  }
});

/**
 * DELETE /api/compliance/:id
 * Delete a compliance item
 */
complianceRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const item = await prisma.complianceItem.findUnique({
      where: { id },
    });

    if (!item) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Compliance item not found",
        },
      });
    }

    await prisma.complianceItem.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting compliance item:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete compliance item",
      },
    });
  }
});

/**
 * POST /api/compliance/:id/attachments
 * Add an attachment to a compliance item
 */
complianceRouter.post("/:id/attachments", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { url, filename, mimeType, uploadedAt } = req.body;

    if (!url || !filename) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "url and filename are required",
        },
      });
    }

    const updated = await addAttachmentToComplianceItem(id, {
      url,
      filename,
      mimeType,
      uploadedAt: uploadedAt ? new Date(uploadedAt) : undefined,
    });

    res.status(201).json({
      data: updated,
      message: "Attachment added successfully",
    });
  } catch (error: any) {
    console.error("Error adding attachment:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to add attachment",
      },
    });
  }
});

/**
 * DELETE /api/compliance/:id/attachments/:attachmentId
 * Remove an attachment from a compliance item
 */
complianceRouter.delete("/:id/attachments/:attachmentId", async (req: Request, res: Response) => {
  try {
    const { id, attachmentId } = req.params;

    const updated = await removeAttachmentFromComplianceItem(id, attachmentId);

    res.json({
      data: updated,
      message: "Attachment removed successfully",
    });
  } catch (error: any) {
    console.error("Error removing attachment:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to remove attachment",
      },
    });
  }
});

