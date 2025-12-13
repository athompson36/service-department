/**
 * Quote Service
 * 
 * Handles quote calculation, generation, and business rules
 */

import prisma from '../lib/prisma';
import { interpretJob, analyzeJobImages } from './openaiService';

export interface QuoteLineItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  type: 'material' | 'labor' | 'service' | 'other';
  partId?: string;
  notes?: string;
}

export interface QuoteCalculation {
  lineItems: QuoteLineItem[];
  subtotal: number;
  materialMarkup: number; // Percentage
  materialMarkupAmount: number;
  laborTotal: number;
  serviceFee: number;
  minimumCharge: number;
  tax: number; // Percentage
  taxAmount: number;
  total: number;
}

export interface QuoteConfig {
  materialMarkupPercent: number; // Default markup on materials (e.g., 30 = 30%)
  laborRate: number; // Hourly labor rate
  serviceFee: number; // Base service call fee
  minimumCharge: number; // Minimum job charge
  taxRate: number; // Tax percentage (e.g., 8.5 = 8.5%)
}

const DEFAULT_QUOTE_CONFIG: QuoteConfig = {
  materialMarkupPercent: 30, // 30% markup on materials
  laborRate: 125, // $125/hour
  serviceFee: 150, // $150 service call fee
  minimumCharge: 500, // $500 minimum job charge
  taxRate: 0, // No tax by default (varies by location)
};

/**
 * Calculate quote from job materials and labor
 */
export async function calculateQuote(
  jobId: string,
  config: Partial<QuoteConfig> = {}
): Promise<QuoteCalculation> {
  const quoteConfig = { ...DEFAULT_QUOTE_CONFIG, ...config };

  // Get job with materials
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      materials: {
        include: {
          part: true,
        },
      },
    },
  });

  if (!job) {
    throw new Error('Job not found');
  }

  const lineItems: QuoteLineItem[] = [];

  // Calculate material costs
  let materialSubtotal = 0;
  for (const material of job.materials) {
    const unitPrice = material.unitPrice
      ? parseFloat(material.unitPrice.toString())
      : material.unitCost
      ? parseFloat(material.unitCost.toString())
      : 0;

    const quantity = parseFloat(material.quantity.toString());
    const total = unitPrice * quantity;

    materialSubtotal += total;

    lineItems.push({
      description: material.part.name,
      quantity,
      unit: material.unit || material.part.defaultUnit,
      unitPrice,
      total,
      type: 'material',
      partId: material.partId,
      notes: material.notes || undefined,
    });
  }

  // Apply material markup
  const materialMarkupAmount =
    (materialSubtotal * quoteConfig.materialMarkupPercent) / 100;

  // Calculate labor (if provided in future, for now estimate from materials)
  const laborTotal = 0; // Will be calculated from labor hours if provided

  // Service fee
  const serviceFee = quoteConfig.serviceFee;

  // Subtotal before tax
  const subtotal = materialSubtotal + materialMarkupAmount + laborTotal + serviceFee;

  // Apply minimum charge if needed
  const minimumCharge = subtotal < quoteConfig.minimumCharge
    ? quoteConfig.minimumCharge - subtotal
    : 0;

  // Calculate tax
  const taxAmount = ((subtotal + minimumCharge) * quoteConfig.taxRate) / 100;

  // Total
  const total = subtotal + minimumCharge + taxAmount;

  return {
    lineItems,
    subtotal: materialSubtotal,
    materialMarkup: quoteConfig.materialMarkupPercent,
    materialMarkupAmount,
    laborTotal,
    serviceFee,
    minimumCharge,
    tax: quoteConfig.taxRate,
    taxAmount,
    total,
  };
}

/**
 * Generate quote number (e.g., Q24-066)
 */
export async function generateQuoteNumber(jobId: string): Promise<string> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: { jobNumber: true },
  });

  if (!job) {
    throw new Error('Job not found');
  }

  // If job has a job number, use it as base (e.g., 24-066 -> Q24-066)
  if (job.jobNumber) {
    return `Q${job.jobNumber}`;
  }

  // Otherwise, generate based on year and sequence
  const year = new Date().getFullYear().toString().slice(-2);
  const existingQuotes = await prisma.quote.count({
    where: {
      quoteNumber: {
        startsWith: `Q${year}-`,
      },
    },
  });

  const sequence = String(existingQuotes + 1).padStart(3, '0');
  return `Q${year}-${sequence}`;
}

/**
 * Generate quote with AI interpretation
 */
export async function generateQuoteWithAI(
  jobId: string,
  options: {
    useAI?: boolean;
    photoUrls?: string[];
    voiceTranscript?: string;
    quoteConfig?: Partial<QuoteConfig>;
  } = {}
): Promise<{
  quote: any;
  interpretation?: any;
}> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      customer: true,
      billingProfile: true,
    },
  });

  if (!job) {
    throw new Error('Job not found');
  }

  // AI interpretation if requested
  let interpretation = null;
  if (options.useAI) {
    try {
      // Analyze images if provided
      let imageAnalysis = null;
      if (options.photoUrls && options.photoUrls.length > 0) {
        imageAnalysis = await analyzeJobImages(options.photoUrls);
      }

      // Interpret job
      interpretation = await interpretJob({
        jobDescription: job.notes || undefined,
        notes: job.notes || undefined,
        photoUrls: options.photoUrls,
        voiceTranscript: options.voiceTranscript,
      });

      // Merge image analysis materials into interpretation
      if (imageAnalysis) {
        interpretation.materials = [
          ...interpretation.materials,
          ...imageAnalysis.materials,
        ];
        if (imageAnalysis.observations.length > 0) {
          interpretation.specialRequirements = [
            ...(interpretation.specialRequirements || []),
            ...imageAnalysis.observations,
          ];
        }
      }
    } catch (error) {
      console.error('Error in AI interpretation:', error);
      // Continue without AI interpretation
    }
  }

  // Calculate quote
  const calculation = await calculateQuote(jobId, options.quoteConfig);

  // Generate quote number
  const quoteNumber = await generateQuoteNumber(jobId);

  // Create quote record
  // Default to single-line pricing (showLineItems: false) per Rod's vision
  const quote = await prisma.quote.create({
    data: {
      jobId,
      billingProfileId: job.billingProfileId || undefined,
      quoteNumber,
      status: 'draft',
      subtotal: calculation.subtotal,
      tax: calculation.taxAmount,
      total: calculation.total,
      lineItemsJson: calculation.lineItems as any,
      showLineItems: false, // Default to single-line pricing (Rod's vision)
      materialMarkup: calculation.materialMarkup,
      laborTotal: calculation.laborTotal,
      serviceFee: calculation.serviceFee,
      minimumCharge: calculation.minimumCharge,
      aiInterpretationJson: interpretation ? (interpretation as any) : undefined,
    },
    include: {
      job: {
        include: {
          customer: true,
        },
      },
      billingProfile: true,
    },
  });

  return { quote, interpretation };
}

