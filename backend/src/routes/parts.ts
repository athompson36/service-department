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
import { analyzeCSVStructure, mapCSVRowToPart } from "../services/csvAnalysisService";
import { analyzeAndNormalizePartsBatch } from "../services/partsDatabaseMaintenanceService";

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
    'text/plain', // Some systems send CSV as text/plain
    'application/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
  ];
  
  // Also check file extension as fallback
  const fileExt = path.extname(file.originalname).toLowerCase();
  const allowedExtensions = ['.csv', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.gif', '.webp'];
  
  if (allowedMimes.includes(file.mimetype) || allowedExtensions.includes(fileExt)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} (${fileExt}) not allowed. Allowed types: CSV, Excel, Images.`));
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

    console.log(`[PARTS] GET /api/parts - Found ${parts.length} parts`);
    console.log(`[PARTS] Query params:`, req.query);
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

          // Parse header - handle quoted CSV values
          const parseCSVLine = (line: string): string[] => {
            const result: string[] = [];
            let current = '';
            let inQuotes = false;
            for (let i = 0; i < line.length; i++) {
              const char = line[i];
              if (char === '"') {
                inQuotes = !inQuotes;
              } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
              } else {
                current += char;
              }
            }
            result.push(current.trim());
            return result;
          };

          const headers = parseCSVLine(lines[0]);
          console.log('[PARTS IMPORT] CSV Headers:', headers);
          
          // Parse first few rows to create sample data for AI analysis
          const sampleRows: Array<Record<string, string>> = [];
          for (let i = 1; i < Math.min(6, lines.length); i++) {
            const values = parseCSVLine(lines[i]);
            if (values.length === 0) continue;
            const row: Record<string, string> = {};
            headers.forEach((header, index) => {
              row[header] = values[index] || '';
            });
            sampleRows.push(row);
          }

          // Use AI to analyze CSV structure and map columns
          console.log('[PARTS IMPORT] ============================================');
          console.log('[PARTS IMPORT] STARTING CSV ANALYSIS');
          console.log('[PARTS IMPORT] Headers:', headers);
          console.log('[PARTS IMPORT] Sample rows count:', sampleRows.length);
          let columnMappings;
          try {
            console.log('[PARTS IMPORT] Calling analyzeCSVStructure...');
            const analysis = await analyzeCSVStructure(headers, sampleRows);
            columnMappings = analysis.mappings;
            console.log('[PARTS IMPORT] ✅ AI Analysis Complete!');
            console.log('[PARTS IMPORT] AI Analysis Result:', {
              mappings: columnMappings,
              detectedFormat: analysis.detectedFormat,
              confidence: analysis.confidence,
              reasoning: analysis.reasoning,
            });
            console.log('[PARTS IMPORT] VERIFYING MAPPINGS:');
            console.log(`[PARTS IMPORT]   - name: "${columnMappings.name}"`);
            console.log(`[PARTS IMPORT]   - category: "${columnMappings.category || 'NOT MAPPED'}"`);
            console.log(`[PARTS IMPORT]   - defaultUnit: "${columnMappings.defaultUnit || 'NOT MAPPED'}"`);
            console.log(`[PARTS IMPORT]   - partNumber: "${columnMappings.partNumber || 'NOT MAPPED'}"`);
            console.log(`[PARTS IMPORT]   - description: "${columnMappings.description || 'NOT MAPPED'}"`);
          } catch (analysisError: any) {
            console.error('[PARTS IMPORT] ❌ AI analysis failed:', analysisError.message);
            console.error('[PARTS IMPORT] Stack:', analysisError.stack);
            console.error('[PARTS IMPORT] Using fallback heuristics...');
            // Fallback to basic heuristics (handled in analyzeCSVStructure)
            const analysis = await analyzeCSVStructure(headers, sampleRows);
            columnMappings = analysis.mappings;
            console.log('[PARTS IMPORT] Fallback mappings:', columnMappings);
          }
          console.log('[PARTS IMPORT] ============================================');

          // Parse all rows using AI-detected mappings
          for (let i = 1; i < lines.length; i++) {
            const values = parseCSVLine(lines[i]);
            if (values.length === 0) continue;
            
            // Convert row array to object
            const row: Record<string, string> = {};
            headers.forEach((header, index) => {
              row[header] = values[index] || '';
            });

            // Map row to part using AI-detected column mappings
            const material = mapCSVRowToPart(row, columnMappings);
            
            // Skip if name is missing
            if (!material.name || material.name.trim() === '') {
              console.log(`[PARTS IMPORT] Skipping row ${i}: no name found`);
              continue;
            }
            
            materials.push(material);
            console.log(`[PARTS IMPORT] Parsed material: ${material.name} (${material.partNumber || 'no part number'})`);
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
            String(h || "").trim()
          );
          
          // Parse first few rows to create sample data for AI analysis
          const sampleRows: Array<Record<string, string>> = [];
          for (let i = 1; i < Math.min(6, jsonData.length); i++) {
            const row = jsonData[i] as any[];
            if (!row) continue;
            const rowObj: Record<string, string> = {};
            headers.forEach((header, index) => {
              rowObj[header] = String(row[index] || '').trim();
            });
            sampleRows.push(rowObj);
          }

          // Use AI to analyze Excel structure and map columns
          console.log('[PARTS IMPORT] Analyzing Excel structure with AI...');
          let columnMappings;
          try {
            const analysis = await analyzeCSVStructure(headers, sampleRows);
            columnMappings = analysis.mappings;
            console.log('[PARTS IMPORT] AI Analysis Result:', {
              mappings: columnMappings,
              detectedFormat: analysis.detectedFormat,
              confidence: analysis.confidence,
            });
          } catch (analysisError: any) {
            console.error('[PARTS IMPORT] AI analysis failed, using fallback:', analysisError.message);
            const analysis = await analyzeCSVStructure(headers, sampleRows);
            columnMappings = analysis.mappings;
          }

          // Parse all rows using AI-detected mappings
          for (let i = 1; i < jsonData.length; i++) {
            const row = jsonData[i] as any[];
            if (!row) continue;

            // Convert row array to object
            const rowObj: Record<string, string> = {};
            headers.forEach((header, index) => {
              rowObj[header] = String(row[index] || '').trim();
            });

            // Map row to part using AI-detected column mappings
            const material = mapCSVRowToPart(rowObj, columnMappings);
            
            // Skip if name is missing
            if (!material.name || material.name.trim() === '') {
              continue;
            }

            materials.push(material);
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

      console.log(`[PARTS IMPORT] Starting import of ${materials.length} materials`);

      // Use AI with context rules to analyze and normalize all parts
      console.log('[PARTS IMPORT] Analyzing and normalizing parts with AI (using database maintenance rules)...');
      console.log('[PARTS IMPORT] Sample material:', materials[0]);
      let normalizedParts: Map<string, any> = new Map();
      
      if (materials.length > 0) {
        try {
          console.log('[PARTS IMPORT] Calling analyzeAndNormalizePartsBatch...');
          const normalized = await analyzeAndNormalizePartsBatch(materials.map(m => ({
            name: m.name || '',
            description: m.description,
            partNumber: m.partNumber,
            category: m.category,
            defaultUnit: m.defaultUnit,
            size: (m as any).size,
            type: (m as any).type,
            material: (m as any).material,
          })));
          normalizedParts = normalized;
          console.log(`[PARTS IMPORT] AI analyzed and normalized ${normalized.size} parts`);
          console.log('[PARTS IMPORT] Sample normalized part:', Array.from(normalized.values())[0]);
        } catch (normalizeError: any) {
          console.error('[PARTS IMPORT] AI normalization failed:', normalizeError);
          console.error('[PARTS IMPORT] Error stack:', normalizeError.stack);
          console.error('[PARTS IMPORT] Using original data without AI normalization');
          // Continue with original materials
        }
      } else {
        console.log('[PARTS IMPORT] No materials to normalize');
      }

      for (const material of materials) {
        try {
          // Get AI-normalized version if available
          const normalized = normalizedParts.get(material.name);
          let finalPart;
          
          if (normalized && normalized.confidence > 0.3) {
            console.log(`[PARTS IMPORT] Using AI-normalized part: ${material.name} -> ${normalized.name}`);
            console.log(`[PARTS IMPORT]   Original: category="${material.category}", unit="${material.defaultUnit}"`);
            console.log(`[PARTS IMPORT]   Normalized: category="${normalized.category}", unit="${normalized.defaultUnit}"`);
            console.log(`[PARTS IMPORT]   Confidence: ${normalized.confidence}`);
            
            // CRITICAL: Validate that normalized values make sense
            const unitKeywords = ['each', 'ft', 'lb', 'box', 'roll', 'piece', 'pcs', 'pkg'];
            const categoryKeywords = ['conduit', 'wire', 'box', 'switch', 'breaker', 'outlet'];
            
            if (normalized.category && unitKeywords.some(kw => normalized.category!.toLowerCase().includes(kw))) {
              console.error(`[PARTS IMPORT] ❌ ERROR: Normalized category "${normalized.category}" contains unit value! Using original category.`);
              normalized.category = material.category || 'Uncategorized';
            }
            if (normalized.defaultUnit && categoryKeywords.some(kw => normalized.defaultUnit!.toLowerCase().includes(kw))) {
              console.error(`[PARTS IMPORT] ❌ ERROR: Normalized unit "${normalized.defaultUnit}" contains category value! Using original unit.`);
              normalized.defaultUnit = material.defaultUnit || 'each';
            }
            
            finalPart = {
              name: normalized.name,
              partNumber: normalized.partNumber || material.partNumber,
              category: normalized.category,
              description: normalized.description || material.description,
              defaultUnit: normalized.defaultUnit || material.defaultUnit || 'each',
              normalized: true,
              confidence: normalized.confidence,
            };
            
            console.log(`[PARTS IMPORT] Final part to save: category="${finalPart.category}", unit="${finalPart.defaultUnit}"`);
          } else {
            if (normalized) {
              console.log(`[PARTS IMPORT] AI confidence too low (${normalized.confidence}) for ${material.name}, using original data`);
            } else {
              console.log(`[PARTS IMPORT] No AI normalization available for ${material.name}, using original data`);
            }
            finalPart = {
              name: material.name.trim(),
              partNumber: material.partNumber?.trim() || null,
              category: material.category?.trim() || 'Uncategorized',
              description: material.description?.trim() || null,
              defaultUnit: material.defaultUnit || 'each',
              normalized: false,
              confidence: 0,
            };
          }

          // Check if exists
          let existing = null;
          if (finalPart.partNumber) {
            existing = await prisma.part.findUnique({
              where: { partNumber: finalPart.partNumber },
            });
          }
          if (!existing) {
            existing = await prisma.part.findFirst({
              where: { name: finalPart.name },
            });
          }

          if (existing) {
            console.log(`[PARTS IMPORT] Skipped existing part: ${finalPart.name} (${finalPart.partNumber || 'no part number'})`);
            results.skipped++;
            continue;
          }

          // Create part with normalized data
          const createdPart = await prisma.part.create({
            data: {
              name: finalPart.name,
              partNumber: finalPart.partNumber || null,
              category: finalPart.category,
              defaultUnit: finalPart.defaultUnit,
              description: finalPart.description || null,
              isCommon: false,
              isTruckStock: false,
              importSource: req.file.originalname,
              importedAt: new Date(),
              metadataJson: {
                normalized: finalPart.normalized,
                confidence: finalPart.confidence,
                originalName: material.name,
              },
            },
          });
          console.log(`[PARTS IMPORT] Created part: ${createdPart.name} (${createdPart.id}) - Category: ${finalPart.category}${finalPart.normalized ? ' (AI normalized)' : ''}`);
          results.created++;
        } catch (error: any) {
          console.error(`[PARTS IMPORT] Error creating part ${material.name}:`, error);
          results.errors++;
          results.errorsList.push({
            name: material.name,
            error: error.message,
          });
        }
      }

      console.log(`[PARTS IMPORT] Import complete: ${results.created} created, ${results.skipped} skipped, ${results.errors} errors`);
      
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

