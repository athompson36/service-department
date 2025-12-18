/**
 * Files API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { filesRouter } from '../../routes/files';

const app = express();
app.use(express.json());
app.use('/api/files', filesRouter);

describe('Files API Integration Tests', () => {
  describe('POST /api/files/jobs/:jobId/upload', () => {
    it('should upload a file to a job', async () => {
      // Note: In real tests, you'd use a test file
      const response = await request(app)
        .post('/api/files/jobs/job-123/upload')
        .attach('file', Buffer.from('fake-file-data'), 'test.pdf')
        .field('description', 'Test file upload')
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('filename');
      expect(response.body.data.jobId).toBe('job-123');
    });

    it('should reject invalid job ID', async () => {
      const response = await request(app)
        .post('/api/files/jobs/invalid id/upload')
        .attach('file', Buffer.from('fake-file-data'), 'test.pdf')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject missing file', async () => {
      const response = await request(app)
        .post('/api/files/jobs/job-123/upload')
        .field('description', 'Test file upload')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/files/jobs/:jobId', () => {
    it('should list files for a job', async () => {
      const response = await request(app)
        .get('/api/files/jobs/job-123')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should return 404 for invalid job ID format', async () => {
      const response = await request(app)
        .get('/api/files/jobs/invalid id')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/files/:id', () => {
    it('should get file metadata', async () => {
      // First upload a file
      const uploadResponse = await request(app)
        .post('/api/files/jobs/job-123/upload')
        .attach('file', Buffer.from('fake-file-data'), 'test.pdf')
        .field('description', 'Test file');

      const fileId = uploadResponse.body.data.id;

      const response = await request(app)
        .get(`/api/files/${fileId}`)
        .expect(200);

      expect(response.body.data.id).toBe(fileId);
    });

    it('should return 404 for non-existent file', async () => {
      const response = await request(app)
        .get('/api/files/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET /api/files/:id/download', () => {
    it('should download a file', async () => {
      // First upload a file
      const uploadResponse = await request(app)
        .post('/api/files/jobs/job-123/upload')
        .attach('file', Buffer.from('fake-file-data'), 'test.pdf')
        .field('description', 'Test file');

      const fileId = uploadResponse.body.data.id;

      const response = await request(app)
        .get(`/api/files/${fileId}/download`)
        .expect(200);

      expect(response.headers['content-type']).toBeDefined();
    });
  });

  describe('DELETE /api/files/:id', () => {
    it('should delete a file', async () => {
      // First upload a file
      const uploadResponse = await request(app)
        .post('/api/files/jobs/job-123/upload')
        .attach('file', Buffer.from('fake-file-data'), 'test.pdf')
        .field('description', 'Test file');

      const fileId = uploadResponse.body.data.id;

      await request(app)
        .delete(`/api/files/${fileId}`)
        .expect(204);
    });
  });
});

