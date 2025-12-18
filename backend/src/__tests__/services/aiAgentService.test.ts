/**
 * AI Agent Service Unit Tests
 */

import {
  executeAgentTask,
  isAgentEnabled,
  getAgentStatus,
  getAllAgentStatuses,
  getAgentApiKey,
} from '../../services/aiAgentService';
import { getAgentConfig, loadAgentContext } from '../../config/aiAgents';

jest.mock('../../config/aiAgents');
jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: jest.fn(),
      },
    },
  }));
});

describe('AIAgentService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getAgentApiKey', () => {
    it('should get API key for agent', () => {
      (getAgentConfig as jest.Mock).mockReturnValue({
        id: 'job-interpretation',
        apiKeyEnvVar: 'OPENAI_API_KEY_JOB_INTERPRETATION',
      });

      process.env.OPENAI_API_KEY_JOB_INTERPRETATION = 'test-agent-key';

      const apiKey = getAgentApiKey('job-interpretation');

      expect(apiKey).toBe('test-agent-key');
    });

    it('should fall back to default API key', () => {
      (getAgentConfig as jest.Mock).mockReturnValue({
        id: 'job-interpretation',
        apiKeyEnvVar: undefined,
      });

      process.env.OPENAI_API_KEY = 'default-key';

      const apiKey = getAgentApiKey('job-interpretation');

      expect(apiKey).toBe('default-key');
    });
  });

  describe('executeAgentTask', () => {
    it('should execute agent task successfully', async () => {
      (getAgentConfig as jest.Mock).mockReturnValue({
        id: 'job-interpretation',
        name: 'Job Interpretation',
        enabled: true,
        defaultModel: 'gpt-4',
        temperature: 0.7,
        maxTokens: 2000,
      });

      (loadAgentContext as jest.Mock).mockReturnValue('Agent context');

      const mockResponse = {
        choices: [{
          message: {
            content: 'Test response',
          },
        }],
      };

      const OpenAI = require('openai');
      const mockClient = new OpenAI();
      mockClient.chat.completions.create.mockResolvedValue(mockResponse);

      process.env.OPENAI_API_KEY = 'test-key';
      jest.resetModules();

      const result = await executeAgentTask({
        agentId: 'job-interpretation',
        messages: [
          { role: 'user', content: 'Test message' },
        ],
      });

      expect(result).toBe('Test response');
    });

    it('should throw error if agent disabled', async () => {
      (getAgentConfig as jest.Mock).mockReturnValue({
        id: 'job-interpretation',
        name: 'Job Interpretation',
        enabled: false,
      });

      await expect(executeAgentTask({
        agentId: 'job-interpretation',
        messages: [{ role: 'user', content: 'Test' }],
      })).rejects.toThrow('is disabled');
    });

    it('should throw error if API key not configured', async () => {
      (getAgentConfig as jest.Mock).mockReturnValue({
        id: 'job-interpretation',
        name: 'Job Interpretation',
        enabled: true,
      });

      process.env.OPENAI_API_KEY = '';
      jest.resetModules();

      await expect(executeAgentTask({
        agentId: 'job-interpretation',
        messages: [{ role: 'user', content: 'Test' }],
      })).rejects.toThrow('API key not configured');
    });
  });

  describe('isAgentEnabled', () => {
    it('should check if agent is enabled', () => {
      (getAgentConfig as jest.Mock).mockReturnValue({
        enabled: true,
      });

      expect(isAgentEnabled('job-interpretation')).toBe(true);
    });

    it('should return false if agent disabled', () => {
      (getAgentConfig as jest.Mock).mockReturnValue({
        enabled: false,
      });

      expect(isAgentEnabled('job-interpretation')).toBe(false);
    });
  });

  describe('getAgentStatus', () => {
    it('should get agent status', () => {
      (getAgentConfig as jest.Mock).mockReturnValue({
        id: 'job-interpretation',
        enabled: true,
      });

      process.env.OPENAI_API_KEY = 'test-key';
      jest.resetModules();

      const status = getAgentStatus('job-interpretation');

      expect(status).toHaveProperty('id');
      expect(status).toHaveProperty('configured');
    });
  });

  describe('getAllAgentStatuses', () => {
    it('should get all agent statuses', () => {
      const statuses = getAllAgentStatuses();

      expect(statuses).toBeInstanceOf(Array);
    });
  });
});

