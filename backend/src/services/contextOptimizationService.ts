/**
 * Context Optimization Service
 * Optimizes AI agent context files for better performance and cost efficiency
 */

import { AgentId, getAgentConfig, loadAgentContext, saveAgentContext } from '../config/aiAgents';
import { getAllAgentStatuses } from './aiAgentService';
import { logger } from '../utils/logger';
import { aiCostTracking } from './aiCostTracking';

const log = logger.withContext('ContextOptimizationService');

/**
 * Context optimization result
 */
export interface ContextOptimizationResult {
  agentId: AgentId;
  originalLength: number;
  optimizedLength: number;
  reduction: number; // percentage
  estimatedTokenSavings: number; // per request
  estimatedCostSavings: number; // per 1000 requests
  changes: string[];
}

/**
 * Context Optimization Service
 */
export class ContextOptimizationService {
  /**
   * Optimize a context file
   */
  async optimizeContext(agentId: AgentId): Promise<ContextOptimizationResult> {
    const originalContext = loadAgentContext(agentId);
    const originalLength = originalContext.length;
    
    // Apply optimization techniques
    const optimized = this.applyOptimizations(originalContext, agentId);
    const optimizedLength = optimized.length;
    const reduction = ((originalLength - optimizedLength) / originalLength) * 100;
    
    // Estimate token savings (rough estimate: 1 token ≈ 4 characters)
    const tokenSavings = (originalLength - optimizedLength) / 4;
    
    // Estimate cost savings (using gpt-4o pricing: $0.0025 per 1K input tokens)
    const costPerRequest = (tokenSavings / 1000) * 0.0025;
    const costPer1000Requests = costPerRequest * 1000;
    
    const changes = this.identifyChanges(originalContext, optimized);
    
    return {
      agentId,
      originalLength,
      optimizedLength,
      reduction,
      estimatedTokenSavings: Math.round(tokenSavings),
      estimatedCostSavings: costPer1000Requests,
      changes,
    };
  }

  /**
   * Apply optimization techniques to context
   */
  applyOptimizations(context: string, agentId: AgentId): string {
    let optimized = context;

    // 1. Remove redundant whitespace
    optimized = optimized.replace(/\n{3,}/g, '\n\n'); // Max 2 newlines
    optimized = optimized.replace(/[ \t]+/g, ' '); // Multiple spaces to single

    // 2. Remove redundant sections
    optimized = this.removeRedundantSections(optimized);

    // 3. Consolidate similar instructions
    optimized = this.consolidateInstructions(optimized);

    // 4. Use abbreviations where appropriate
    optimized = this.useAbbreviations(optimized);

    // 5. Remove verbose explanations
    optimized = this.removeVerboseExplanations(optimized);

    // 6. Optimize formatting
    optimized = this.optimizeFormatting(optimized);

    // 7. Agent-specific optimizations
    optimized = this.applyAgentSpecificOptimizations(optimized, agentId);

    return optimized.trim();
  }

  /**
   * Remove redundant sections
   */
  private removeRedundantSections(context: string): string {
    // Remove duplicate LIMITATIONS sections
    const limitationsRegex = /LIMITATIONS:[\s\S]*?(?=\n[A-Z]+:|$)/gi;
    const matches = context.match(limitationsRegex);
    if (matches && matches.length > 1) {
      // Keep only the first one
      const firstLimitation = matches[0];
      context = context.replace(limitationsRegex, '');
      context += '\n\n' + firstLimitation;
    }

    return context;
  }

  /**
   * Consolidate similar instructions
   */
  private consolidateInstructions(context: string): string {
    // Consolidate similar bullet points
    // This is a simplified version - in production, use NLP to identify similar instructions
    return context;
  }

  /**
   * Use abbreviations where appropriate
   */
  private useAbbreviations(context: string): string {
    const abbreviations: Record<string, string> = {
      'for example': 'e.g.',
      'that is': 'i.e.',
      'do not': "don't",
      'cannot': "can't",
      'will not': "won't",
      'should not': "shouldn't",
    };

    let optimized = context;
    for (const [full, abbrev] of Object.entries(abbreviations)) {
      const regex = new RegExp(`\\b${full}\\b`, 'gi');
      optimized = optimized.replace(regex, abbrev);
    }

    return optimized;
  }

  /**
   * Remove verbose explanations
   */
  private removeVerboseExplanations(context: string): string {
    // Remove overly verbose phrases
    const verbosePhrases = [
      /it is important to note that/gi,
      /it should be noted that/gi,
      /it is worth mentioning that/gi,
      /please be aware that/gi,
      /keep in mind that/gi,
    ];

    let optimized = context;
    for (const phrase of verbosePhrases) {
      optimized = optimized.replace(phrase, '');
    }

    return optimized;
  }

  /**
   * Optimize formatting
   */
  private optimizeFormatting(context: string): string {
    // Remove unnecessary dashes in lists
    let optimized = context.replace(/^-\s+/gm, '• ');

    // Consolidate section headers
    optimized = optimized.replace(/^([A-Z\s]+):\s*$/gm, (match) => {
      return match.trim() + '\n';
    });

    return optimized;
  }

  /**
   * Apply agent-specific optimizations
   */
  private applyAgentSpecificOptimizations(context: string, agentId: AgentId): string {
    switch (agentId) {
      case 'master-ai':
        // Master AI can have more verbose context since it's the coordinator
        // But we can still optimize repetitive instructions
        return context.replace(/Always query the database/g, 'Query the database');
      
      case 'job-interpretation':
        // Consolidate material extraction instructions
        return context.replace(/Required electrical materials[\s\S]*?Include/g, 'Materials: Extract electrical materials (conduit, boxes, wire, breakers, switches, outlets, panels, etc.)');
      
      default:
        return context;
    }
  }

  /**
   * Identify changes made during optimization
   */
  private identifyChanges(original: string, optimized: string): string[] {
    const changes: string[] = [];
    
    if (original.length !== optimized.length) {
      changes.push(`Length reduced from ${original.length} to ${optimized.length} characters`);
    }

    // Count sections
    const originalSections = (original.match(/^[A-Z\s]+:$/gm) || []).length;
    const optimizedSections = (optimized.match(/^[A-Z\s]+:$/gm) || []).length;
    if (originalSections !== optimizedSections) {
      changes.push(`Sections consolidated from ${originalSections} to ${optimizedSections}`);
    }

    // Check for removed redundancy
    const originalLimitations = (original.match(/LIMITATIONS:/gi) || []).length;
    const optimizedLimitations = (optimized.match(/LIMITATIONS:/gi) || []).length;
    if (originalLimitations > optimizedLimitations) {
      changes.push(`Removed ${originalLimitations - optimizedLimitations} duplicate LIMITATIONS sections`);
    }

    return changes;
  }

  /**
   * Optimize all agent contexts
   */
  async optimizeAllContexts(): Promise<ContextOptimizationResult[]> {
    const allAgents = getAllAgentStatuses();
    const results: ContextOptimizationResult[] = [];

    for (const agent of allAgents) {
      if (agent.enabled && agent.configured) {
        try {
          const result = await this.optimizeContext(agent.id);
          results.push(result);
        } catch (error) {
          log.error(`Error optimizing context for ${agent.id}`, error instanceof Error ? error : new Error(String(error)));
        }
      }
    }

    return results;
  }

  /**
   * Apply optimized context to file
   */
  async applyOptimizedContext(agentId: AgentId, dryRun = false): Promise<ContextOptimizationResult> {
    const result = await this.optimizeContext(agentId);

    if (!dryRun) {
      const optimizedContext = this.applyOptimizations(loadAgentContext(agentId), agentId);
      saveAgentContext(agentId, optimizedContext);
      log.info('Applied optimized context', { agentId, reduction: `${result.reduction.toFixed(1)}%` });
    }

    return result;
  }

  /**
   * Get context statistics
   */
  getContextStatistics(agentId: AgentId): {
    length: number;
    estimatedTokens: number;
    estimatedCostPerRequest: number;
    sections: number;
    wordCount: number;
  } {
    const context = loadAgentContext(agentId);
    const length = context.length;
    const estimatedTokens = Math.ceil(length / 4); // Rough estimate
    const estimatedCostPerRequest = (estimatedTokens / 1000) * 0.0025; // gpt-4o pricing
    const sections = (context.match(/^[A-Z\s]+:$/gm) || []).length;
    const wordCount = context.split(/\s+/).length;

    return {
      length,
      estimatedTokens,
      estimatedCostPerRequest,
      sections,
      wordCount,
    };
  }

  /**
   * Compare context versions
   */
  compareContexts(original: string, optimized: string): {
    lengthDiff: number;
    tokenDiff: number;
    costDiff: number;
    similarity: number; // 0-1
  } {
    const lengthDiff = original.length - optimized.length;
    const tokenDiff = lengthDiff / 4;
    const costDiff = (tokenDiff / 1000) * 0.0025;

    // Calculate similarity using simple word overlap
    const originalWords = new Set(original.toLowerCase().split(/\s+/));
    const optimizedWords = new Set(optimized.toLowerCase().split(/\s+/));
    const intersection = new Set([...originalWords].filter(x => optimizedWords.has(x)));
    const union = new Set([...originalWords, ...optimizedWords]);
    const similarity = intersection.size / union.size;

    return {
      lengthDiff,
      tokenDiff: Math.round(tokenDiff),
      costDiff,
      similarity,
    };
  }
}

// Export singleton instance
export const contextOptimizationService = new ContextOptimizationService();
export default contextOptimizationService;

