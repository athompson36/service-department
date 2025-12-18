/**
 * Health Monitoring Middleware Tests
 */

import { Request, Response, NextFunction } from 'express';
import { healthMonitoringMiddleware } from '../../middleware/healthMonitoring';
import { recordEndpointMetric } from '../../services/healthMonitoringService';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';

jest.mock('../../services/healthMonitoringService', () => ({
  recordEndpointMetric: jest.fn(),
}));

describe('HealthMonitoringMiddleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = createMockRequest();
    res = createMockResponse();
    next = jest.fn();
    jest.clearAllMocks();
  });

  it('should skip health endpoints', () => {
    req.path = '/api/health';
    healthMonitoringMiddleware(req as Request, res as Response, next);

    expect(next).toHaveBeenCalled();
    expect(recordEndpointMetric).not.toHaveBeenCalled();
  });

  it('should skip root endpoint', () => {
    req.path = '/';
    healthMonitoringMiddleware(req as Request, res as Response, next);

    expect(next).toHaveBeenCalled();
    expect(recordEndpointMetric).not.toHaveBeenCalled();
  });

  it('should skip static assets', () => {
    req.path = '/static/image.png';
    healthMonitoringMiddleware(req as Request, res as Response, next);

    expect(next).toHaveBeenCalled();
    expect(recordEndpointMetric).not.toHaveBeenCalled();
  });

  it('should track API endpoint metrics', (done) => {
    req.path = '/api/v1/jobs';
    req.method = 'GET';
    res.statusCode = 200;

    healthMonitoringMiddleware(req as Request, res as Response, next);

    expect(next).toHaveBeenCalled();

    // Wait for async metric recording
    setTimeout(() => {
      expect(recordEndpointMetric).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should track response time', (done) => {
    req.path = '/api/v1/customers';
    req.method = 'POST';
    res.statusCode = 201;

    healthMonitoringMiddleware(req as Request, res as Response, next);

    // Simulate response end
    if (res.end) {
      res.end();
    }

    setTimeout(() => {
      expect(recordEndpointMetric).toHaveBeenCalled();
      const callArgs = (recordEndpointMetric as jest.Mock).mock.calls[0];
      expect(callArgs[0]).toBe('/api/v1/customers');
      expect(callArgs[1]).toBe('POST');
      expect(callArgs[2]).toHaveProperty('responseTime');
      done();
    }, 100);
  });

  it('should mark 5xx errors as failures', (done) => {
    req.path = '/api/v1/jobs';
    req.method = 'GET';
    res.statusCode = 500;

    healthMonitoringMiddleware(req as Request, res as Response, next);

    if (res.end) {
      res.end();
    }

    setTimeout(() => {
      expect(recordEndpointMetric).toHaveBeenCalled();
      const callArgs = (recordEndpointMetric as jest.Mock).mock.calls[0];
      expect(callArgs[2]).toHaveProperty('success', false);
      expect(callArgs[2]).toHaveProperty('error');
      done();
    }, 100);
  });

  it('should mark 4xx errors as client errors', (done) => {
    req.path = '/api/v1/jobs';
    req.method = 'GET';
    res.statusCode = 404;

    healthMonitoringMiddleware(req as Request, res as Response, next);

    if (res.end) {
      res.end();
    }

    setTimeout(() => {
      expect(recordEndpointMetric).toHaveBeenCalled();
      const callArgs = (recordEndpointMetric as jest.Mock).mock.calls[0];
      expect(callArgs[2]).toHaveProperty('success', true); // Client errors don't count as server failures
      done();
    }, 100);
  });

  it('should handle errors in metric recording gracefully', (done) => {
    (recordEndpointMetric as jest.Mock).mockImplementation(() => {
      throw new Error('Recording failed');
    });

    req.path = '/api/v1/jobs';
    req.method = 'GET';
    res.statusCode = 200;

    healthMonitoringMiddleware(req as Request, res as Response, next);

    if (res.end) {
      res.end();
    }

    setTimeout(() => {
      // Should not throw error
      expect(next).toHaveBeenCalled();
      done();
    }, 100);
  });
});

