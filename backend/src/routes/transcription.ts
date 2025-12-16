import { Router, Request, Response } from "express";
import multer from "multer";
import {
  transcribeAudio,
  transcribeAudioFromBase64,
  transcribeText,
  isVoiceTranscriptionConfigured,
} from "../services/voiceTranscriptionService";
import {
  extractTextFromImage,
  extractBusinessCardData,
  extractStructuredDataFromImage,
  isOCRConfigured,
} from "../services/ocrService";
import {
  analyzeJobImages,
  extractMaterialListFromImages,
} from "../services/openaiService";

export const transcriptionRouter = Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB limit (OpenAI Whisper limit)
  },
});

/**
 * POST /api/transcription/audio
 * Transcribe audio file
 */
transcriptionRouter.post("/audio", upload.single("audio"), async (req: Request, res: Response) => {
  try {
    if (!isVoiceTranscriptionConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "Voice transcription is not configured. OpenAI API key required.",
        },
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Audio file is required",
        },
      });
    }

    const { language, prompt, responseFormat, temperature } = req.body;

    const result = await transcribeAudio(req.file.buffer, {
      language,
      prompt,
      responseFormat: responseFormat || "verbose_json",
      temperature: temperature ? parseFloat(temperature) : undefined,
    });

    res.json({
      data: result,
      message: "Audio transcribed successfully",
    });
  } catch (error: any) {
    console.error("Error transcribing audio:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to transcribe audio",
      },
    });
  }
});

/**
 * POST /api/transcription/text
 * Verify and improve text transcription from Apple Speech Recognition using ChatGPT
 * This is the new primary method for iOS devices
 */
transcriptionRouter.post("/text", async (req: Request, res: Response) => {
  try {
    const { text, language, context, verify } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "text is required and must be a string",
        },
      });
    }

    const result = await transcribeText(text, {
      language,
      context,
      verify: verify !== false, // Default to true
    });

    res.json({
      data: result,
      message: "Text transcription verified and improved successfully",
    });
  } catch (error: any) {
    console.error("Error processing text transcription:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to process text transcription",
      },
    });
  }
});

/**
 * POST /api/transcription/audio/base64
 * Transcribe audio from base64 data (fallback for non-Apple devices)
 */
transcriptionRouter.post("/audio/base64", async (req: Request, res: Response) => {
  try {
    if (!isVoiceTranscriptionConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "Voice transcription is not configured.",
        },
      });
    }

    const { base64Data, mimeType, language, prompt } = req.body;

    if (!base64Data) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "base64Data is required",
        },
      });
    }

    const result = await transcribeAudioFromBase64(base64Data, {
      mimeType,
      language,
      prompt,
    });

    res.json({
      data: result,
      message: "Audio transcribed successfully",
    });
  } catch (error: any) {
    console.error("Error transcribing audio from base64:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to transcribe audio",
      },
    });
  }
});

/**
 * POST /api/transcription/ocr
 * Extract text from image using OCR
 */
transcriptionRouter.post("/ocr", upload.single("image"), async (req: Request, res: Response) => {
  try {
    if (!isOCRConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "OCR is not configured. OpenAI API key required.",
        },
      });
    }

    if (!req.file && !req.body.imageUrl) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Image file or imageUrl is required",
        },
      });
    }

    const { prompt, detail } = req.body;
    const imageSource = req.file ? req.file.buffer : req.body.imageUrl;

    const result = await extractTextFromImage(imageSource, {
      prompt,
      detail: detail || "auto",
    });

    res.json({
      data: result,
      message: "Text extracted successfully",
    });
  } catch (error: any) {
    console.error("Error performing OCR:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to extract text from image",
      },
    });
  }
});

/**
 * POST /api/transcription/business-card
 * Extract business card data from image
 */
transcriptionRouter.post("/business-card", upload.single("image"), async (req: Request, res: Response) => {
  try {
    if (!isOCRConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "OCR is not configured.",
        },
      });
    }

    if (!req.file && !req.body.imageUrl) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Image file or imageUrl is required",
        },
      });
    }

    const imageSource = req.file ? req.file.buffer : req.body.imageUrl;

    const result = await extractBusinessCardData(imageSource);

    res.json({
      data: result,
      message: "Business card data extracted successfully",
    });
  } catch (error: any) {
    console.error("Error extracting business card data:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to extract business card data",
      },
    });
  }
});

/**
 * POST /api/transcription/structured
 * Extract structured data from document image
 */
transcriptionRouter.post("/structured", upload.single("image"), async (req: Request, res: Response) => {
  try {
    if (!isOCRConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "OCR is not configured.",
        },
      });
    }

    if (!req.file && !req.body.imageUrl) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Image file or imageUrl is required",
        },
      });
    }

    const { structure } = req.body;

    if (!structure || !structure.fields || !Array.isArray(structure.fields)) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "structure with fields array is required",
        },
      });
    }

    const imageSource = req.file ? req.file.buffer : req.body.imageUrl;

    const result = await extractStructuredDataFromImage(imageSource, structure);

    res.json({
      data: result,
      message: "Structured data extracted successfully",
    });
  } catch (error: any) {
    console.error("Error extracting structured data:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to extract structured data",
      },
    });
  }
});

/**
 * POST /api/transcription/images/analyze
 * Enhanced image analysis for job photos
 */
transcriptionRouter.post("/images/analyze", async (req: Request, res: Response) => {
  try {
    const { imageUrls } = req.body;

    if (!imageUrls || !Array.isArray(imageUrls) || imageUrls.length === 0) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "imageUrls array is required",
        },
      });
    }

    const result = await analyzeJobImages(imageUrls);

    res.json({
      data: result,
      message: "Images analyzed successfully",
    });
  } catch (error: any) {
    console.error("Error analyzing images:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to analyze images",
      },
    });
  }
});

/**
 * POST /api/transcription/images/materials
 * Extract material list from job photos
 */
transcriptionRouter.post("/images/materials", async (req: Request, res: Response) => {
  try {
    const { imageUrls } = req.body;

    if (!imageUrls || !Array.isArray(imageUrls) || imageUrls.length === 0) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "imageUrls array is required",
        },
      });
    }

    const result = await extractMaterialListFromImages(imageUrls);

    res.json({
      data: result,
      message: "Material list extracted successfully",
    });
  } catch (error: any) {
    console.error("Error extracting material list:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to extract material list",
      },
    });
  }
});

/**
 * GET /api/transcription/status
 * Check transcription and OCR service status
 */
transcriptionRouter.get("/status", async (req: Request, res: Response) => {
  try {
    res.json({
      data: {
        voiceTranscription: isVoiceTranscriptionConfigured(),
        ocr: isOCRConfigured(),
      },
    });
  } catch (error: any) {
    console.error("Error checking transcription status:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to check transcription status",
      },
    });
  }
});


