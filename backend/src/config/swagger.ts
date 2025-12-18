/**
 * Swagger/OpenAPI Configuration
 */

import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'The Service Department API',
      version: '1.0.0',
      description: 'API documentation for The Service Department field operations system',
      contact: {
        name: 'API Support',
        email: 'support@servicedepartment.com',
      },
    },
    servers: [
      {
        url: 'http://localhost:4000',
        description: 'Development server',
      },
      {
        url: 'https://api.servicedepartment.com',
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
          description: 'API Key authentication',
        },
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'API Key',
          description: 'Bearer token authentication (API key)',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: {
                  type: 'string',
                  example: 'VALIDATION_ERROR',
                  description: 'Error code identifying the type of error',
                },
                message: {
                  type: 'string',
                  example: 'Invalid request data',
                  description: 'Human-readable error message',
                },
                details: {
                  type: 'object',
                  description: 'Additional error details (optional)',
                },
              },
              required: ['code', 'message'],
            },
          },
          required: ['error'],
        },
        ValidationError: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'VALIDATION_ERROR' },
                message: { type: 'string', example: 'Validation failed' },
                fields: {
                  type: 'object',
                  description: 'Field-specific validation errors',
                  additionalProperties: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
              },
            },
          },
        },
        NotFoundError: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'NOT_FOUND' },
                message: { type: 'string', example: 'Resource not found' },
              },
            },
          },
        },
        Customer: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', example: '123e4567-e89b-12d3-a456-426614174000' },
            name: { type: 'string', example: 'John Doe' },
            phone: { type: 'string', nullable: true, example: '+1-555-123-4567' },
            primaryEmail: { type: 'string', format: 'email', nullable: true, example: 'john@example.com' },
            notes: { type: 'string', nullable: true, example: 'Preferred contact method: email' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
          required: ['id', 'name'],
        },
        Job: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            jobNumber: { type: 'string', nullable: true, example: 'JOB-2024-001' },
            customerId: { type: 'string', format: 'uuid' },
            status: { 
              type: 'string', 
              enum: ['pending', 'scheduled', 'in-progress', 'completed', 'cancelled'],
              example: 'pending',
            },
            jobSiteAddressLine1: { type: 'string', example: '123 Main St' },
            city: { type: 'string', example: 'San Francisco' },
            state: { type: 'string', example: 'CA' },
            postalCode: { type: 'string', example: '94102' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
          required: ['id', 'customerId', 'status'],
        },
        Quote: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            quoteNumber: { type: 'string', example: 'QUOTE-2024-001' },
            jobId: { type: 'string', format: 'uuid' },
            status: {
              type: 'string',
              enum: ['draft', 'sent', 'accepted', 'rejected', 'expired'],
            },
            total: { type: 'number', format: 'decimal', example: 1500.00 },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Invoice: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            invoiceNumber: { type: 'string', example: 'INV-2024-001' },
            jobId: { type: 'string', format: 'uuid' },
            status: {
              type: 'string',
              enum: ['draft', 'sent', 'paid', 'overdue', 'cancelled'],
            },
            total: { type: 'number', format: 'decimal', example: 2000.00 },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        ApiResponse: {
          type: 'object',
          properties: {
            data: {
              description: 'Response data (varies by endpoint)',
            },
            meta: {
              type: 'object',
              description: 'Metadata (pagination, etc.)',
              properties: {
                page: { type: 'integer' },
                pageSize: { type: 'integer' },
                total: { type: 'integer' },
              },
            },
          },
        },
      },
    },
    security: [
      {
        ApiKeyAuth: [],
      },
      {
        BearerAuth: [],
      },
    ],
  },
  apis: ['./src/routes/*.ts', './src/index.ts'], // Path to the API files
};

export const swaggerSpec = swaggerJsdoc(options);










