/**
 * Master AI Service Unit Tests
 */

import { MasterAIService } from '../../services/masterAIService';
import { executeAgentTask, getAllAgentStatuses } from '../../services/aiAgentService';
import { databaseQueryService } from '../../services/databaseQueryService';

jest.mock('../../services/aiAgentService');
jest.mock('../../services/databaseQueryService', () => ({
  databaseQueryService: {
    getDatabaseStats: jest.fn(),
    queryParts: jest.fn(),
    queryJobs: jest.fn(),
    queryCustomers: jest.fn(),
    queryEmployees: jest.fn(),
  },
}));

describe('MasterAIService', () => {
  let service: MasterAIService;

  beforeEach(() => {
    service = new MasterAIService();
    jest.clearAllMocks();
  });

  describe('processChatMessage', () => {
    it('should process chat message and return response', async () => {
      (getAllAgentStatuses as jest.Mock).mockResolvedValue([
        { id: 'job-interpretation', configured: true, enabled: true },
        { id: 'image-analysis', configured: true, enabled: true },
      ]);

      (databaseQueryService.getDatabaseStats as jest.Mock).mockResolvedValue({
        success: true,
        data: {
          parts: 100,
          jobs: 50,
          customers: 25,
          employees: 10,
        },
      });

      (executeAgentTask as jest.Mock).mockResolvedValue('This is a test response');

      const result = await service.processChatMessage([
        { role: 'user', content: 'Hello, what can you help me with?' },
      ]);

      expect(result).toHaveProperty('response');
      expect(result.response).toBe('This is a test response');
    });

    it('should handle database queries', async () => {
      (getAllAgentStatuses as jest.Mock).mockResolvedValue([]);
      (databaseQueryService.getDatabaseStats as jest.Mock).mockResolvedValue({
        success: true,
        data: {},
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(
        'I found 10 parts matching your query. [QUERY:parts] [FILTERS:{"search":"wire"}]'
      );

      (databaseQueryService.queryParts as jest.Mock).mockResolvedValue({
        success: true,
        data: [{ id: 'part-1', name: 'Wire' }],
      });

      const result = await service.processChatMessage([
        { role: 'user', content: 'Show me all wire parts' },
      ]);

      expect(result).toHaveProperty('response');
    });

    it('should coordinate with specialized agents', async () => {
      (getAllAgentStatuses as jest.Mock).mockResolvedValue([
        { id: 'job-interpretation', configured: true, enabled: true },
      ]);

      (databaseQueryService.getDatabaseStats as jest.Mock).mockResolvedValue({
        success: true,
        data: {},
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(
        '[AGENT:job-interpretation] [COMMAND:Analyze this job description]'
      );

      const result = await service.processChatMessage([
        { role: 'user', content: 'Analyze this job: Install 5 outlets' },
      ]);

      expect(result).toHaveProperty('response');
      expect(result).toHaveProperty('agentUsed');
    });
  });

  describe('queryDatabase', () => {
    it('should query parts', async () => {
      (databaseQueryService.queryParts as jest.Mock).mockResolvedValue({
        success: true,
        data: [{ id: 'part-1', name: 'Wire' }],
      });

      const result = await service.queryDatabase('parts', { search: 'wire' });

      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('data');
    });

    it('should query jobs', async () => {
      (databaseQueryService.queryJobs as jest.Mock).mockResolvedValue({
        success: true,
        data: [{ id: 'job-1', jobNumber: 'JOB-001' }],
      });

      const result = await service.queryDatabase('jobs', { status: 'active' });

      expect(result).toHaveProperty('success', true);
    });

    it('should query customers', async () => {
      (databaseQueryService.queryCustomers as jest.Mock).mockResolvedValue({
        success: true,
        data: [{ id: 'customer-1', name: 'Test Customer' }],
      });

      const result = await service.queryDatabase('customers', { search: 'test' });

      expect(result).toHaveProperty('success', true);
    });

    it('should query employees', async () => {
      (databaseQueryService.queryEmployees as jest.Mock).mockResolvedValue({
        success: true,
        data: [{ id: 'employee-1', name: 'Test Employee' }],
      });

      const result = await service.queryDatabase('employees', { isActive: true });

      expect(result).toHaveProperty('success', true);
    });
  });
});

