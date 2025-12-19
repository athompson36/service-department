/**
 * Job Service Tests
 */

import { jobService } from '../../services/jobService';
import apiClient from '../../config/api';
import { localStorageService } from '../../services/localStorageService';

// Mock dependencies
jest.mock('../../config/api');
jest.mock('../../services/localStorageService');

const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;
const mockedLocalStorage = localStorageService as jest.Mocked<typeof localStorageService>;

describe('jobService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getJobs', () => {
    it('fetches jobs from server and saves to local storage', async () => {
      const mockJobs = [
        { id: '1', jobNumber: 'JOB-001', status: 'scheduled' },
        { id: '2', jobNumber: 'JOB-002', status: 'in-progress' },
      ];

      mockedApiClient.get.mockResolvedValueOnce({
        data: { success: true, data: mockJobs },
      } as any);

      mockedLocalStorage.saveJobs.mockResolvedValueOnce(undefined);

      const result = await jobService.getJobs();

      expect(mockedApiClient.get).toHaveBeenCalledWith('/jobs', { params: undefined });
      expect(mockedLocalStorage.saveJobs).toHaveBeenCalledWith(mockJobs);
      expect(result).toEqual(mockJobs);
    });

    it('returns cached jobs when server is unavailable', async () => {
      const cachedJobs = [
        { id: '1', jobNumber: 'JOB-001', status: 'scheduled' },
      ];

      mockedApiClient.get.mockRejectedValueOnce(new Error('Network error'));
      mockedLocalStorage.getJobs.mockResolvedValueOnce(cachedJobs);

      const result = await jobService.getJobs();

      expect(result).toEqual(cachedJobs);
    });

    it('filters cached jobs by status when server is unavailable', async () => {
      const cachedJobs = [
        { id: '1', jobNumber: 'JOB-001', status: 'scheduled' },
        { id: '2', jobNumber: 'JOB-002', status: 'completed' },
      ];

      mockedApiClient.get.mockRejectedValueOnce(new Error('Network error'));
      mockedLocalStorage.getJobs.mockResolvedValueOnce(cachedJobs);

      const result = await jobService.getJobs({ status: 'scheduled' });

      expect(result).toEqual([cachedJobs[0]]);
    });

    it('filters cached jobs by customerId when server is unavailable', async () => {
      const cachedJobs = [
        { id: '1', jobNumber: 'JOB-001', customerId: '1' },
        { id: '2', jobNumber: 'JOB-002', customerId: '2' },
      ];

      mockedApiClient.get.mockRejectedValueOnce(new Error('Network error'));
      mockedLocalStorage.getJobs.mockResolvedValueOnce(cachedJobs);

      const result = await jobService.getJobs({ customerId: '1' });

      expect(result).toEqual([cachedJobs[0]]);
    });
  });

  describe('getJob', () => {
    it('fetches a single job by ID', async () => {
      const mockJob = { id: '1', jobNumber: 'JOB-001', status: 'scheduled' };

      mockedApiClient.get.mockResolvedValueOnce({
        data: { success: true, data: mockJob },
      } as any);

      const result = await jobService.getJob('1');

      expect(mockedApiClient.get).toHaveBeenCalledWith('/jobs/1');
      expect(result).toEqual(mockJob);
    });
  });

  describe('createJob', () => {
    it('creates a new job', async () => {
      const jobData = {
        customerId: '1',
        description: 'Test job',
        status: 'scheduled',
      };
      const mockJob = { id: '1', ...jobData };

      mockedApiClient.post.mockResolvedValueOnce({
        data: { success: true, data: mockJob },
      } as any);

      const result = await jobService.createJob(jobData);

      expect(mockedApiClient.post).toHaveBeenCalledWith('/jobs', jobData);
      expect(result).toEqual(mockJob);
    });
  });

  describe('updateJob', () => {
    it('updates an existing job', async () => {
      const updates = { status: 'in-progress' };
      const mockJob = { id: '1', status: 'in-progress' };

      mockedApiClient.patch.mockResolvedValueOnce({
        data: { success: true, data: mockJob },
      } as any);

      const result = await jobService.updateJob('1', updates);

      expect(mockedApiClient.patch).toHaveBeenCalledWith('/jobs/1', updates);
      expect(result).toEqual(mockJob);
    });
  });

  describe('deleteJob', () => {
    it('deletes a job', async () => {
      mockedApiClient.delete.mockResolvedValueOnce({} as any);

      await jobService.deleteJob('1');

      expect(mockedApiClient.delete).toHaveBeenCalledWith('/jobs/1');
    });
  });
});

