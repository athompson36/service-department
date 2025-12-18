/**
 * Legal Aid Service
 * AI-powered legal assistance, contract review, and risk identification
 */

import prisma from '../lib/prisma';
import { executeAgentTask } from './aiAgentService';

export interface ContractReview {
  summary: string;
  keyTerms: Array<{ term: string; description: string; importance: 'high' | 'medium' | 'low' }>;
  risks: Array<{ risk: string; severity: 'high' | 'medium' | 'low'; recommendation: string }>;
  recommendations: string[];
  overallAssessment: 'favorable' | 'neutral' | 'unfavorable';
}

export interface LegalQuestionResponse {
  answer: string;
  relatedConcepts: string[];
  recommendations: string[];
  requiresAttorney: boolean;
}

/**
 * Review a contract
 */
export async function reviewContract(
  contractText: string,
  contractType: string = 'service agreement'
): Promise<ContractReview> {
  try {
    const result = await executeAgentTask({
      agentId: 'legal-aid',
      messages: [
        {
          role: 'user',
          content: `Review this ${contractType} contract for an electrical contracting business:

${contractText}

Provide a comprehensive review including:
- Summary of the contract
- Key terms and their implications
- Identified risks and their severity
- Recommendations for improvement
- Overall assessment

Return a JSON object with all review information.`,
        },
      ],
      responseFormat: 'json_object',
    });

    const parsed = JSON.parse(result);

    return {
      summary: parsed.summary || '',
      keyTerms: parsed.keyTerms || [],
      risks: parsed.risks || [],
      recommendations: parsed.recommendations || [],
      overallAssessment: parsed.overallAssessment || 'neutral',
    };
  } catch (error: any) {
    console.error('Error reviewing contract:', error);
    throw error;
  }
}

/**
 * Answer a legal question
 */
export async function answerLegalQuestion(question: string): Promise<LegalQuestionResponse> {
  try {
    const result = await executeAgentTask({
      agentId: 'legal-aid',
      messages: [
        {
          role: 'user',
          content: `Answer this legal question for an electrical contracting business:

${question}

Provide:
- A clear, helpful answer
- Related legal concepts
- Recommendations
- Whether this requires consultation with an attorney

Return a JSON object with the response.`,
        },
      ],
      responseFormat: 'json_object',
    });

    const parsed = JSON.parse(result);

    return {
      answer: parsed.answer || '',
      relatedConcepts: parsed.relatedConcepts || [],
      recommendations: parsed.recommendations || [],
      requiresAttorney: parsed.requiresAttorney === true,
    };
  } catch (error: any) {
    console.error('Error answering legal question:', error);
    throw error;
  }
}

/**
 * Identify legal risks
 */
export async function identifyLegalRisks(context: {
  contracts?: number;
  employees?: number;
  customers?: number;
  recentIssues?: string[];
}): Promise<{
  risks: Array<{ risk: string; severity: 'high' | 'medium' | 'low'; mitigation: string }>;
  recommendations: string[];
}> {
  try {
    const prompt = `Identify legal risks for an electrical contracting business:

Contracts: ${context.contracts || 0}
Employees: ${context.employees || 0}
Customers: ${context.customers || 0}
Recent Issues: ${context.recentIssues?.join(', ') || 'None'}

Analyze potential legal risks including:
- Contract risks
- Employment law risks
- Liability risks
- Compliance risks
- Intellectual property risks

For each risk, provide mitigation strategies.

Return a JSON object with risks and recommendations.`;

    const result = await executeAgentTask({
      agentId: 'legal-aid',
      messages: [{ role: 'user', content: prompt }],
      responseFormat: 'json_object',
    });

    const parsed = JSON.parse(result);

    return {
      risks: parsed.risks || [],
      recommendations: parsed.recommendations || [],
    };
  } catch (error: any) {
    console.error('Error identifying legal risks:', error);
    throw error;
  }
}

/**
 * Draft a legal document
 */
export async function draftLegalDocument(
  documentType: 'contract' | 'agreement' | 'letter' | 'notice',
  requirements: string
): Promise<{ draft: string; notes: string[] }> {
  try {
    const result = await executeAgentTask({
      agentId: 'legal-aid',
      messages: [
        {
          role: 'user',
          content: `Draft a ${documentType} for an electrical contracting business with these requirements:

${requirements}

Create a professional, legally sound draft. Include all standard clauses and protections for the business.

Return a JSON object with the draft text and notes about important clauses.`,
        },
      ],
      responseFormat: 'json_object',
    });

    const parsed = JSON.parse(result);

    return {
      draft: parsed.draft || '',
      notes: parsed.notes || [],
    };
  } catch (error: any) {
    console.error(`Error drafting ${documentType}:`, error);
    throw error;
  }
}









