/**
 * Compliance Scanner Service
 * AI-powered compliance document scanning and tracking
 */

import prisma from '../lib/prisma';
import { executeAgentTask } from './aiAgentService';

export interface ComplianceScanResult {
  documentType: string;
  entityName: string;
  identifier: string;
  expirationDate?: Date;
  issueDate?: Date;
  requirements: string[];
  missingItems: string[];
  status: 'compliant' | 'non-compliant' | 'expiring-soon' | 'expired';
  notes?: string;
}

/**
 * Scan a document for compliance information
 */
export async function scanComplianceDocument(
  documentText: string,
  documentImageUrl?: string
): Promise<ComplianceScanResult> {
  try {
    const messages: any[] = [
      {
        role: 'user',
        content: `Scan this document for compliance requirements for an electrical contracting business:

${documentText ? `Text Content:\n${documentText}` : ''}

${documentImageUrl ? `Image URL: ${documentImageUrl}` : ''}

Extract and identify:
- Document type (license, permit, certification, registration, insurance, bond)
- Entity name (company or person name)
- Identifier (license number, permit number, etc.)
- Expiration date
- Issue date
- Compliance requirements
- Missing or incomplete information
- Compliance status

Return a JSON object with all extracted information.`,
      },
    ];

    if (documentImageUrl) {
      messages[0].content = [
        { type: 'text', text: messages[0].content },
        { type: 'image_url', image_url: { url: documentImageUrl } },
      ];
    }

    const result = await executeAgentTask({
      agentId: 'compliance-scanner',
      messages,
      responseFormat: 'json_object',
    });

    const parsed = JSON.parse(result);

    return {
      documentType: parsed.documentType || 'Unknown',
      entityName: parsed.entityName || '',
      identifier: parsed.identifier || '',
      expirationDate: parsed.expirationDate ? new Date(parsed.expirationDate) : undefined,
      issueDate: parsed.issueDate ? new Date(parsed.issueDate) : undefined,
      requirements: parsed.requirements || [],
      missingItems: parsed.missingItems || [],
      status: parsed.status || 'non-compliant',
      notes: parsed.notes,
    };
  } catch (error: any) {
    console.error('Error scanning compliance document:', error);
    throw error;
  }
}

/**
 * Analyze compliance status
 */
export async function analyzeComplianceStatus(): Promise<{
  compliant: number;
  nonCompliant: number;
  expiringSoon: number;
  expired: number;
  recommendations: string[];
  aiEnhanced?: boolean;
}> {
  try {
    const complianceItems = await prisma.complianceItem.findMany();

    const now = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

    let compliant = 0;
    let nonCompliant = 0;
    let expiringSoon = 0;
    let expired = 0;

    for (const item of complianceItems) {
      if (!item.expiresOn) {
        nonCompliant++;
        continue;
      }

      const expiresOn = new Date(item.expiresOn);
      if (expiresOn < now) {
        expired++;
      } else if (expiresOn <= thirtyDaysFromNow) {
        expiringSoon++;
      } else {
        compliant++;
      }
    }

    const baselineRecommendations: string[] = [];
    if (expired > 0) {
      baselineRecommendations.push(`Renew ${expired} expired compliance item(s) immediately to avoid lapses.`);
    }
    if (expiringSoon > 0) {
      baselineRecommendations.push(`Schedule renewal for ${expiringSoon} compliance item(s) expiring within 30 days.`);
    }
    if (complianceItems.length === 0) {
      baselineRecommendations.push('Add core contractor licenses, general liability insurance, workers compensation, and vehicle registrations to begin automated tracking.');
    } else if (expired === 0 && expiringSoon === 0) {
      baselineRecommendations.push('All tracked compliance items are current. Review renewal reminders quarterly.');
    }

    try {
      const prompt = `Analyze compliance status for an electrical contracting business:

Total Compliance Items: ${complianceItems.length}
Compliant: ${compliant}
Non-Compliant: ${nonCompliant}
Expiring Soon (within 30 days): ${expiringSoon}
Expired: ${expired}

Provide recommendations for maintaining compliance, addressing issues, and preventing future problems.

Return a JSON object with recommendations array.`;

      const result = await executeAgentTask({
        agentId: 'compliance-scanner',
        messages: [{ role: 'user', content: prompt }],
        responseFormat: 'json_object',
      });

      const parsed = JSON.parse(result);

      return {
        compliant,
        nonCompliant,
        expiringSoon,
        expired,
        recommendations: Array.isArray(parsed.recommendations) && parsed.recommendations.length > 0
          ? parsed.recommendations
          : baselineRecommendations,
        aiEnhanced: true,
      };
    } catch (_aiError) {
      return {
        compliant,
        nonCompliant,
        expiringSoon,
        expired,
        recommendations: baselineRecommendations,
        aiEnhanced: false,
      };
    }
  } catch (error: any) {
    console.error('Error analyzing compliance status:', error);
    throw error;
  }
}

/**
 * Identify missing compliance requirements
 */
export async function identifyMissingComplianceRequirements(
  businessType: string = 'electrical contractor',
  state: string = 'CA'
): Promise<string[]> {
  try {
    const existingItems = await prisma.complianceItem.findMany();
    const existingTypes = existingItems.map((item: any) => String(item.type || '').toLowerCase());

    const baselineRequired = [
      `State Electrical Contractor License (${state})`,
      'General Liability Insurance Certificate',
      'Workers Compensation Insurance Policy',
      'Contractor Surety Bond',
      'Commercial Fleet / Vehicle Registrations',
      'OSHA Safety & Continuing Education Certifications',
    ];

    try {
      const prompt = `Identify required compliance items for a ${businessType} operating in ${state}:

Existing compliance items:
${existingTypes.join(', ') || 'None'}

List all required licenses, permits, certifications, registrations, insurance, and bonds that are typically required for this type of business in this state.

Return a JSON object with a "required" array of compliance item types that should be present.`;

      const result = await executeAgentTask({
        agentId: 'compliance-scanner',
        messages: [{ role: 'user', content: prompt }],
        responseFormat: 'json_object',
      });

      const parsed = JSON.parse(result);
      const required = Array.isArray(parsed.required) ? parsed.required : baselineRequired;

      // Filter out items that already exist
      return required.filter((item: string) => !existingTypes.includes(String(item).toLowerCase()));
    } catch (_aiError) {
      return baselineRequired.filter(
        (item) => !existingTypes.some((existing) => existing && item.toLowerCase().includes(existing))
      );
    }
  } catch (error: any) {
    console.error('Error identifying missing compliance requirements:', error);
    throw error;
  }
}









