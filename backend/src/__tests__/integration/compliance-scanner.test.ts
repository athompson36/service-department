/**
 * Compliance Scanner API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { complianceScannerRouter } from '../../routes/compliance-scanner';

const app = express();
app.use(express.json());
app.use('/api/compliance-scanner', complianceScannerRouter);

describe('Compliance Scanner API Integration Tests', () => {
  describe('POST /api/compliance-scanner/scan', () => {
    it('should scan compliance document with text', async () => {
      const response = await request(app)
        .post('/api/compliance-scanner/scan')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          documentText: 'This is a compliance document...',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('complianceItems');
    });

    it('should scan compliance document with image URL', async () => {
      const response = await request(app)
        .post('/api/compliance-scanner/scan')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          documentImageUrl: 'https://example.com/document.jpg',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should reject missing document text and URL', async () => {
      const response = await request(app)
        .post('/api/compliance-scanner/scan')
        .set('Authorization', 'Bearer admin-api-key')
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid image URL', async () => {
      const response = await request(app)
        .post('/api/compliance-scanner/scan')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          documentImageUrl: 'not-a-valid-url',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 403 for non-admin users', async () => {
      const response = await request(app)
        .post('/api/compliance-scanner/scan')
        .set('Authorization', 'Bearer staff-api-key')
        .send({
          documentText: 'Test document',
        })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /api/compliance-scanner/status', () => {
    it('should analyze compliance status', async () => {
      const response = await request(app)
        .get('/api/compliance-scanner/status')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });
  });

  describe('GET /api/compliance-scanner/missing-requirements', () => {
    it('should identify missing compliance requirements', async () => {
      const response = await request(app)
        .get('/api/compliance-scanner/missing-requirements?businessType=electrical contractor&state=CA')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('missingRequirements');
    });

    it('should use default values when parameters not provided', async () => {
      const response = await request(app)
        .get('/api/compliance-scanner/missing-requirements')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });
});

