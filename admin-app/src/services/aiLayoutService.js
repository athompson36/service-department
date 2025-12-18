/**
 * AI Layout Service
 * Uses AI to suggest dashboard layouts and create widgets
 */

import apiService from './apiService';
import logger from './logger';

const log = logger.withContext('AILayoutService');

export const aiLayoutService = {
  /**
   * Get AI-suggested layout based on user preferences
   */
  async suggestLayout(preferences = {}) {
    try {
      const response = await apiService.testAgent('master-ai', {
        messages: [
          {
            role: 'system',
            content: `You are a dashboard layout expert. Analyze the user's preferences and suggest an optimal dashboard layout with widgets. Return a JSON object with a "layout" array containing widget configurations. Each widget should have: id, type, title, icon, color, dataSource, dataPath, size, position, visible.`,
          },
          {
            role: 'user',
            content: `Suggest a dashboard layout for: ${JSON.stringify(preferences)}`,
          },
        ],
      });

      // Parse AI response and extract layout
      try {
        const parsed = JSON.parse(response);
        if (parsed.layout) {
          return parsed.layout;
        }
      } catch {
        // If not JSON, try to extract JSON from response
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (parsed.layout) {
            return parsed.layout;
          }
        }
      }

      return null;
    } catch (error) {
      log.error('Error getting AI layout suggestion', error);
      return null;
    }
  },

  /**
   * Create widget using AI based on description
   */
  async createWidgetFromDescription(description) {
    try {
      const response = await apiService.testAgent('master-ai', {
        messages: [
          {
            role: 'system',
            content: `You are a widget creation expert. Based on the user's description, create a widget configuration. Return ONLY a valid JSON object with: id (string), type (one of: metric, chart_line, chart_bar, chart_pie, table, custom), title (string), icon (emoji string), color (hex color like #007AFF), dataSource (one of: system_health, metrics, jobs, customers, employees, ai_agents, endpoints), dataPath (string JSON path like "overview.totalRequests"), size (object: {width: 1-4, height: 1-4}), position (object: {x: number, y: number}), visible (boolean).`,
          },
          {
            role: 'user',
            content: `Create a widget: ${description}`,
          },
        ],
      });

      try {
        const parsed = JSON.parse(response);
        return parsed;
      } catch {
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
      }

      return null;
    } catch (error) {
      log.error('Error creating widget with AI', error);
      return null;
    }
  },

  /**
   * Optimize existing layout using AI
   */
  async optimizeLayout(currentLayout) {
    try {
      const response = await apiService.testAgent('master-ai', {
        messages: [
          {
            role: 'system',
            content: `You are a dashboard optimization expert. Analyze the current layout and suggest improvements for better usability and information density. Return ONLY a valid JSON object with an "optimized" array of widget configurations. Each widget must have: id, type, title, icon, color, dataSource, dataPath, size (object with width/height 1-4), position (object with x/y numbers), visible (boolean). Optimize positions to minimize empty space and improve visual flow.`,
          },
          {
            role: 'user',
            content: `Optimize this layout: ${JSON.stringify(currentLayout)}`,
          },
        ],
      });

      try {
        const parsed = JSON.parse(response);
        if (parsed.optimized) {
          return parsed.optimized;
        }
      } catch {
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (parsed.optimized) {
            return parsed.optimized;
          }
        }
      }

      return null;
    } catch (error) {
      log.error('Error optimizing layout with AI', error);
      return null;
    }
  },
};

