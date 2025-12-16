import { Router, Request, Response } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import prisma from "../lib/prisma";
import { validatePart } from "../utils/validation";
import { extractMaterialListFromImages } from "../services/openaiService";
import { extractTextFromImage } from "../services/ocrService";
import { authenticateApiKey } from "../middleware/auth";
import * as XLSX from "xlsx";

export const partsRouter = Router();

// Configure multer for file uploads
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext);
    const safeName = baseName.replace(/[^a-zA-Z0-9]/g, '_');
    cb(null, `${safeName}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = [
    'text/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
  ];
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} not allowed. Allowed types: CSV, Excel, Images.`));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
  },
});

/**
 * GET /api/parts
 * List all parts with optional filtering
 */
partsRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { category, search, isCommon, isTruckStock } = req.query;

    const where: any = {};

    if (category) {
      where.category = category as string;
    }

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: "insensitive" } },
        { description: { contains: search as string, mode: "insensitive" } },
        { partNumber: { contains: search as string, mode: "insensitive" } },
      ];
    }

    if (isCommon !== undefined) {
      where.isCommon = isCommon === "true";
    }

    if (isTruckStock !== undefined) {
      where.isTruckStock = isTruckStock === "true";
    }

    const parts = await prisma.part.findMany({
      where,
      include: {
        _count: {
          select: {
            supplierParts: true,
            jobMaterials: true,
          },
        },
      },
      orderBy: [
        { isCommon: "desc" },
        { name: "asc" },
      ],
    });

    res.json({ data: parts });
  } catch (error: any) {
    console.error("Error fetching parts:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch parts",
      },
    });
  }
});

/**
 * GET /api/parts/categories
 * Get list of all part categories
 */
partsRouter.get("/categories", async (_req: Request, res: Response) => {
  try {
    const categories = await prisma.part.findMany({
      select: {
        category: true,
      },
      distinct: ["category"],
      orderBy: {
        category: "asc",
      },
    });

    res.json({
      data: categories.map((c) => c.category),
    });
  } catch (error: any) {
    console.error("Error fetching categories:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch categories",
      },
    });
  }
});

/**
 * GET /api/parts/most-used
 * Get most frequently used parts
 * Returns parts ordered by how many times they've been used in jobs
 */
partsRouter.get("/most-used", async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;

    // Get parts with usage counts, ordered by usage
    const parts = await prisma.part.findMany({
      include: {
        _count: {
          select: {
            jobMaterials: true,
          },
        },
        supplierParts: {
          select: {
            supplier: {
              select: {
                id: true,
                name: true,
              },
            },
            lastCost: true,
          },
          take: 1, // Get first supplier for quick reference
        },
      },
      orderBy: [
        {
          jobMaterials: {
            _count: "desc",
          },
        },
        {
          name: "asc",
        },
      ],
      take: limit,
    });

    // Calculate total usage count and format response
    const partsWithUsage = parts.map((part) => {
      const usageCount = part._count.jobMaterials;
      return {
        ...part,
        usageCount,
        hasUsage: usageCount > 0,
      };
    });

    // If no parts have been used yet, return empty array with helpful message
    const usedParts = partsWithUsage.filter((p) => p.hasUsage);

    res.json({
      data: usedParts,
      summary: {
        total: usedParts.length,
        message: usedParts.length === 0
          ? "No parts have been used in jobs yet. Usage statistics will appear here once materials are added to jobs."
          : undefined,
      },
    });
  } catch (error: any) {
    console.error("Error fetching most used parts:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch most used parts",
      },
    });
  }
});

/**
 * GET /api/parts/:id
 * Get a single part by ID
 */
partsRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const part = await prisma.part.findUnique({
      where: { id },
      include: {
        supplierParts: {
          include: {
            supplier: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        _count: {
          select: {
            jobMaterials: true,
          },
        },
      },
    });

    if (!part) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Part not found",
        },
      });
    }

    res.json({ data: part });
  } catch (error: any) {
    console.error("Error fetching part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch part",
      },
    });
  }
});

/**
 * POST /api/parts
 * Create a new part
 */
partsRouter.post("/", async (req: Request, res: Response) => {
  try {
    const {
      name,
      partNumber,
      category,
      description,
      defaultUnit,
      isCommon,
      isTruckStock,
      metadataJson,
    } = req.body;

    // Validation using validation utility
    const validation = validatePart(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          details: validation.errors,
        },
      });
    }

    // Check for duplicate part number if provided
    if (partNumber) {
      const existing = await prisma.part.findUnique({
        where: { partNumber },
      });

      if (existing) {
        return res.status(409).json({
          error: {
            code: "DUPLICATE",
            message: "Part with this part number already exists",
          },
        });
      }
    }

    const part = await prisma.part.create({
      data: {
        name: name.trim(),
        partNumber: partNumber?.trim() || null,
        category: category.trim(),
        description: description?.trim() || null,
        defaultUnit: defaultUnit?.trim() || "each",
        isCommon: isCommon === true,
        isTruckStock: isTruckStock === true,
        metadataJson: metadataJson || {},
      },
    });

    res.status(201).json({ data: part });
  } catch (error: any) {
    console.error("Error creating part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create part",
      },
    });
  }
});

/**
 * PUT /api/parts/:id
 * Update a part
 */
partsRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if part exists
    const existing = await prisma.part.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Part not found",
        },
      });
    }

    // Build update object
    const data: any = {};
    if (updateData.name !== undefined) data.name = updateData.name.trim();
    if (updateData.partNumber !== undefined) {
      const partNumber = updateData.partNumber?.trim() || null;
      // Check for duplicate if changing part number
      if (partNumber && partNumber !== existing.partNumber) {
        const duplicate = await prisma.part.findUnique({
          where: { partNumber },
        });
        if (duplicate) {
          return res.status(409).json({
            error: {
              code: "DUPLICATE",
              message: "Part with this part number already exists",
            },
          });
        }
      }
      data.partNumber = partNumber;
    }
    if (updateData.category !== undefined) data.category = updateData.category.trim();
    if (updateData.description !== undefined) data.description = updateData.description?.trim() || null;
    if (updateData.defaultUnit !== undefined) data.defaultUnit = updateData.defaultUnit.trim();
    if (updateData.isCommon !== undefined) data.isCommon = updateData.isCommon === true;
    if (updateData.isTruckStock !== undefined) data.isTruckStock = updateData.isTruckStock === true;
    if (updateData.metadataJson !== undefined) data.metadataJson = updateData.metadataJson;

    const part = await prisma.part.update({
      where: { id },
      data,
    });

    res.json({ data: part });
  } catch (error: any) {
    console.error("Error updating part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update part",
      },
    });
  }
});

/**
 * DELETE /api/parts/:id
 * Delete a part
 */
partsRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const part = await prisma.part.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            jobMaterials: true,
            supplierParts: true,
          },
        },
      },
    });

    if (!part) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Part not found",
        },
      });
    }

    // Check if part is in use
    if (part._count.jobMaterials > 0) {
      return res.status(409).json({
        error: {
          code: "IN_USE",
          message: `Cannot delete part: it is used in ${part._count.jobMaterials} job(s)`,
        },
      });
    }

    await prisma.part.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Error deleting part:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete part",
      },
    });
  }
});

/**
 * POST /api/parts/import/csv
 * Import parts from CSV or Excel file
 */
partsRouter.post(
  "/import/csv",
  authenticateApiKey,
  upload.single("file"),
  async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "No file uploaded",
          },
        });
      }

      const filePath = req.file.path;
      const fileExt = path.extname(req.file.originalname).toLowerCase();
      let materials: any[] = [];

      try {
        if (fileExt === ".csv") {
          // Parse CSV
          const fileContent = fs.readFileSync(filePath, "utf-8");
          const lines = fileContent.split("\n").filter((line) => line.trim());
          if (lines.length === 0) {
            throw new Error("CSV file is empty");
          }

          // Parse header
          const headers = lines[0].split(",").map((h) => h.trim());
          const nameIndex = headers.findIndex((h) => 
            h.toLowerCase().includes("name") || h.toLowerCase().includes("part")
          );
          const partNumberIndex = headers.findIndex((h) => 
            h.toLowerCase().includes("part") && h.toLowerCase().includes("number") ||
            h.toLowerCase().includes("item") && h.toLowerCase().includes("#")
          );
          const categoryIndex = headers.findIndex((h) => 
            h.toLowerCase().includes("category")
          );
          const unitIndex = headers.findIndex((h) => 
            h.toLowerCase().includes("unit") || h.toLowerCase().includes("default")
          );
          const descriptionIndex = headers.findIndex((h) => 
            h.toLowerCase().includes("description")
          );

          // Parse rows
          for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(",").map((v) => v.trim());
            if (values.length === 0 || !values[nameIndex]) continue;

            materials.push({
              name: values[nameIndex] || "",
              partNumber: partNumberIndex >= 0 ? values[partNumberIndex] : null,
              category: categoryIndex >= 0 ? values[categoryIndex] : "Uncategorized",
              defaultUnit: unitIndex >= 0 ? values[unitIndex] : "each",
              description: descriptionIndex >= 0 ? values[descriptionIndex] : null,
            });
          }
        } else if (fileExt === ".xlsx" || fileExt === ".xls") {
          // Parse Excel
          if (!XLSX) {
            throw new Error("Excel parsing not available. Please install 'xlsx' package.");
          }
          const workbook = XLSX.readFile(filePath);
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

          if (jsonData.length === 0) {
            throw new Error("Excel file is empty");
          }

          const headers = (jsonData[0] as any[]).map((h: any) => 
            String(h || "").trim().toLowerCase()
          );
          const nameIndex = headers.findIndex((h) => 
            h.includes("name") || h.includes("part")
          );
          const partNumberIndex = headers.findIndex((h) => 
            (h.includes("part") && h.includes("number")) ||
            (h.includes("item") && h.includes("#"))
          );
          const categoryIndex = headers.findIndex((h) => h.includes("category"));
          const unitIndex = headers.findIndex((h) => 
            h.includes("unit") || h.includes("default")
          );
          const descriptionIndex = headers.findIndex((h) => h.includes("description"));

          for (let i = 1; i < jsonData.length; i++) {
            const row = jsonData[i] as any[];
            if (!row || !row[nameIndex]) continue;

            materials.push({
              name: String(row[nameIndex] || "").trim(),
              partNumber: partNumberIndex >= 0 && row[partNumberIndex] 
                ? String(row[partNumberIndex]).trim() 
                : null,
              category: categoryIndex >= 0 && row[categoryIndex]
                ? String(row[categoryIndex]).trim()
                : "Uncategorized",
              defaultUnit: unitIndex >= 0 && row[unitIndex]
                ? String(row[unitIndex]).trim()
                : "each",
              description: descriptionIndex >= 0 && row[descriptionIndex]
                ? String(row[descriptionIndex]).trim()
                : null,
            });
          }
        } else {
          throw new Error(`Unsupported file type: ${fileExt}`);
        }
      } catch (parseError: any) {
        // Clean up file
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        return res.status(400).json({
          error: {
            code: "PARSE_ERROR",
            message: `Failed to parse file: ${parseError.message}`,
          },
        });
      }

      // Clean up file
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      // Import materials
      const results = {
        total: materials.length,
        created: 0,
        skipped: 0,
        errors: 0,
        errorsList: [] as Array<{ name: string; error: string }>,
      };

      for (const material of materials) {
        try {
          // Check if exists
          let existing = null;
          if (material.partNumber) {
            existing = await prisma.part.findUnique({
              where: { partNumber: material.partNumber },
            });
          }
          if (!existing) {
            existing = await prisma.part.findFirst({
              where: { name: material.name },
            });
          }

          if (existing) {
            results.skipped++;
            continue;
          }

          // Create part
          await prisma.part.create({
            data: {
              name: material.name.trim(),
              partNumber: material.partNumber?.trim() || null,
              category: material.category.trim(),
              defaultUnit: material.defaultUnit || "each",
              description: material.description?.trim() || null,
              isCommon: false,
              isTruckStock: false,
              importSource: req.file.originalname,
              importedAt: new Date(),
            },
          });
          results.created++;
        } catch (error: any) {
          results.errors++;
          results.errorsList.push({
            name: material.name,
            error: error.message,
          });
        }
      }

      res.json({
        data: results,
        message: `Import complete: ${results.created} created, ${results.skipped} skipped, ${results.errors} errors`,
      });
    } catch (error: any) {
      console.error("Error importing materials:", error);
      res.status(500).json({
        error: {
          code: "INTERNAL_ERROR",
          message: error.message || "Failed to import materials",
        },
      });
    }
  }
);

/**
 * POST /api/parts/import/image
 * Upload image of material list and extract materials using AI
 */
partsRouter.post(
  "/import/image",
  authenticateApiKey,
  upload.single("image"),
  async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "No image uploaded",
          },
        });
      }

      const filePath = req.file.path;
      let imageUrl: string;

      try {
        // Convert image to base64 data URL for AI analysis
        const imageBuffer = fs.readFileSync(filePath);
        const imageBase64 = imageBuffer.toString("base64");
        imageUrl = `data:${req.file.mimetype};base64,${imageBase64}`;

        // Extract materials using AI
        const extractionResult = await extractMaterialListFromImages([imageUrl]);
        
        const materials = extractionResult.materials || [];
        const lists = extractionResult.lists || [];

        // Combine all materials
        const allMaterials = [
          ...materials,
          ...(lists.flatMap((list) => list.materials || [])),
        ];

        // Clean up file
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }

        // Import materials
        const results = {
          total: allMaterials.length,
          created: 0,
          skipped: 0,
          errors: 0,
          errorsList: [] as Array<{ name: string; error: string }>,
          extracted: allMaterials,
        };

        for (const material of allMaterials) {
          try {
            if (!material.partName) continue;

            // Check if exists
            let existing = null;
            if (material.partNumber) {
              existing = await prisma.part.findUnique({
                where: { partNumber: material.partNumber },
              });
            }
            if (!existing) {
              existing = await prisma.part.findFirst({
                where: { name: material.partName },
              });
            }

            if (existing) {
              results.skipped++;
              continue;
            }

            // Determine category (could be enhanced with AI)
            const category = material.partName.toLowerCase().includes("box") ? "Boxes" :
              material.partName.toLowerCase().includes("conduit") ? "Conduit" :
              material.partName.toLowerCase().includes("connector") ? "Connectors" :
              material.partName.toLowerCase().includes("wire") ? "Wire & Cable" :
              "Uncategorized";

            // Create part
            await prisma.part.create({
              data: {
                name: material.partName.trim(),
                partNumber: material.partNumber?.trim() || null,
                category,
                defaultUnit: material.unit || "each",
                description: material.notes || null,
                isCommon: false,
                isTruckStock: false,
                metadataJson: {
                  extractedFrom: "image_upload",
                  originalImage: req.file.originalname,
                  quantity: material.quantity,
                },
                importSource: req.file.originalname,
                importedAt: new Date(),
              },
            });
            results.created++;
          } catch (error: any) {
            results.errors++;
            results.errorsList.push({
              name: material.partName || "Unknown",
              error: error.message,
            });
          }
        }

        res.json({
          data: results,
          message: `Extracted ${allMaterials.length} materials: ${results.created} created, ${results.skipped} skipped, ${results.errors} errors`,
        });
      } catch (extractionError: any) {
        // Clean up file
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        throw extractionError;
      }
    } catch (error: any) {
      console.error("Error processing image:", error);
      res.status(500).json({
        error: {
          code: "INTERNAL_ERROR",
          message: error.message || "Failed to process image",
        },
      });
    }
  }
);

