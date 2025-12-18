/**
 * Employees API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { employeesRouter } from '../../routes/employees';
import { createMockUser } from '../utils/mockFactories';

const app = express();
app.use(express.json());
app.use('/api/employees', employeesRouter);

describe('Employees API Integration Tests', () => {
  let createdEmployeeId: string;

  describe('POST /api/employees', () => {
    it('should create a new employee', async () => {
      const employeeData = {
        name: 'Test Employee',
        email: 'employee@example.com',
        username: 'testemployee',
        role: 'staff',
        isActive: true,
      };
      
      const response = await request(app)
        .post('/api/employees')
        .send(employeeData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.name).toBe(employeeData.name);
      createdEmployeeId = response.body.data.id;
    });

    it('should reject invalid employee data', async () => {
      const response = await request(app)
        .post('/api/employees')
        .send({
          // Missing required fields
          email: 'invalid-email',
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/employees', () => {
    it('should list all employees', async () => {
      const response = await request(app)
        .get('/api/employees')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should search employees', async () => {
      const response = await request(app)
        .get('/api/employees?search=test')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by active status', async () => {
      const response = await request(app)
        .get('/api/employees?includeInactive=false')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/employees/:id', () => {
    it('should get a specific employee', async () => {
      if (!createdEmployeeId) {
        const createResponse = await request(app)
          .post('/api/employees')
          .send({
            name: 'Test Employee',
            email: 'test@example.com',
            username: 'testuser',
            role: 'staff',
          });
        createdEmployeeId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/employees/${createdEmployeeId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdEmployeeId);
    });

    it('should return 404 for non-existent employee', async () => {
      const response = await request(app)
        .get('/api/employees/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/employees/:id', () => {
    it('should update an employee', async () => {
      if (!createdEmployeeId) {
        const createResponse = await request(app)
          .post('/api/employees')
          .send({
            name: 'Test Employee',
            email: 'test@example.com',
            username: 'testuser',
            role: 'staff',
          });
        createdEmployeeId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/employees/${createdEmployeeId}`)
        .send({
          name: 'Updated Employee Name',
          email: 'updated@example.com',
        })
        .expect(200);

      expect(response.body.data.name).toBe('Updated Employee Name');
    });
  });

  describe('DELETE /api/employees/:id', () => {
    it('should delete an employee', async () => {
      // Create an employee to delete
      const createResponse = await request(app)
        .post('/api/employees')
        .send({
          name: 'Employee to Delete',
          email: 'delete@example.com',
          username: 'deleteuser',
          role: 'staff',
        });
      const employeeId = createResponse.body.data.id;

      await request(app)
        .delete(`/api/employees/${employeeId}`)
        .expect(204);
    });
  });
});

