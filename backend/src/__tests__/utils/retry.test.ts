/**
 * Retry Utility Tests
 */

import { retry, RetryOptions } from '../../utils/retry';

describe('Retry Utility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('retry', () => {
    it('should succeed on first attempt', async () => {
      const fn = jest.fn().mockResolvedValue('success');
      
      const result = await retry(fn);
      
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure and succeed', async () => {
      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce('success');
      
      const promise = retry(fn, { maxAttempts: 2 });
      
      // Fast-forward timers
      jest.advanceTimersByTime(2000);
      
      const result = await promise;
      
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should retry with exponential backoff', async () => {
      const fn = jest.fn().mockRejectedValue(new Error('Network error'));
      
      const promise = retry(fn, {
        maxAttempts: 3,
        initialDelay: 100,
        backoffMultiplier: 2,
      });
      
      // Fast-forward through all retries
      jest.advanceTimersByTime(10000);
      
      await expect(promise).rejects.toThrow('Network error');
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should respect maxDelay', async () => {
      const fn = jest.fn().mockRejectedValue(new Error('Network error'));
      
      const promise = retry(fn, {
        maxAttempts: 5,
        initialDelay: 1000,
        maxDelay: 2000,
        backoffMultiplier: 2,
      });
      
      jest.advanceTimersByTime(20000);
      
      await expect(promise).rejects.toThrow();
      expect(fn).toHaveBeenCalledTimes(5);
    });

    it('should not retry non-retryable errors', async () => {
      const fn = jest.fn().mockRejectedValue(new Error('Validation error'));
      
      const promise = retry(fn, {
        maxAttempts: 3,
        retryableErrors: (error) => error.message.includes('Network'),
      });
      
      await expect(promise).rejects.toThrow('Validation error');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry retryable errors', async () => {
      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('ECONNRESET'))
        .mockResolvedValueOnce('success');
      
      const promise = retry(fn, { maxAttempts: 2 });
      
      jest.advanceTimersByTime(2000);
      
      const result = await promise;
      
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should retry on HTTP 500 errors', async () => {
      const error = new Error('Server error') as any;
      error.statusCode = 500;
      
      const fn = jest.fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce('success');
      
      const promise = retry(fn, { maxAttempts: 2 });
      
      jest.advanceTimersByTime(2000);
      
      const result = await promise;
      
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should retry on rate limit errors', async () => {
      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('Rate limit exceeded'))
        .mockResolvedValueOnce('success');
      
      const promise = retry(fn, { maxAttempts: 2 });
      
      jest.advanceTimersByTime(2000);
      
      const result = await promise;
      
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should fail after max attempts', async () => {
      const fn = jest.fn().mockRejectedValue(new Error('Network error'));
      
      const promise = retry(fn, { maxAttempts: 3 });
      
      jest.advanceTimersByTime(10000);
      
      await expect(promise).rejects.toThrow('Network error');
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should use custom retryableErrors function', async () => {
      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('Custom error'))
        .mockResolvedValueOnce('success');
      
      const promise = retry(fn, {
        maxAttempts: 2,
        retryableErrors: (error) => error.message.includes('Custom'),
      });
      
      jest.advanceTimersByTime(2000);
      
      const result = await promise;
      
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });
  });
});

