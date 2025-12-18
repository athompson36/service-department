/**
 * Transcription API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { transcriptionRouter } from '../../routes/transcription';

const app = express();
app.use(express.json());
app.use('/api/transcription', transcriptionRouter);

describe('Transcription API Integration Tests', () => {
  describe('POST /api/transcription/audio', () => {
    it('should transcribe audio file', async () => {
      // Note: In real tests, you'd use a test audio file
      const response = await request(app)
        .post('/api/transcription/audio')
        .attach('audio', Buffer.from('fake-audio-data'), 'test.mp3')
        .expect(200);

      expect(response.body.data).toBeDefined();
      expect(response.body.message).toBe('Audio transcribed successfully');
    });

    it('should reject missing audio file', async () => {
      const response = await request(app)
        .post('/api/transcription/audio')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid temperature', async () => {
      const response = await request(app)
        .post('/api/transcription/audio')
        .attach('audio', Buffer.from('fake-audio-data'), 'test.mp3')
        .field('temperature', '2.0')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/transcription/text', () => {
    it('should process text transcription', async () => {
      const response = await request(app)
        .post('/api/transcription/text')
        .send({
          text: 'This is a test transcription',
          language: 'en',
          context: 'job description',
        })
        .expect(200);

      expect(response.body.data).toBeDefined();
    });

    it('should reject missing text', async () => {
      const response = await request(app)
        .post('/api/transcription/text')
        .send({
          language: 'en',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/transcription/image', () => {
    it('should extract text from image', async () => {
      const response = await request(app)
        .post('/api/transcription/image')
        .attach('image', Buffer.from('fake-image-data'), 'test.jpg')
        .expect(200);

      expect(response.body.data).toHaveProperty('text');
    });

    it('should reject missing image', async () => {
      const response = await request(app)
        .post('/api/transcription/image')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/transcription/business-card', () => {
    it('should extract business card data', async () => {
      const response = await request(app)
        .post('/api/transcription/business-card')
        .attach('image', Buffer.from('fake-image-data'), 'business-card.jpg')
        .expect(200);

      expect(response.body.data).toHaveProperty('name');
      expect(response.body.data).toHaveProperty('email');
    });
  });
});

