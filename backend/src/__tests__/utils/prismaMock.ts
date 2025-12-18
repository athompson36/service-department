/**
 * Prisma Mock
 * 
 * Mock Prisma client for testing
 */

import { PrismaClient } from '@prisma/client';

/**
 * Create a mock Prisma client
 */
export function createMockPrismaClient(): Partial<PrismaClient> {
  const mockPrisma: any = {};

  // Mock all Prisma models
  const models = [
    'customer',
    'job',
    'part',
    'supplier',
    'user',
    'quote',
    'invoice',
    'purchaseOrder',
    'supplierInvoice',
    'payment',
    'employee',
    'apiKey',
    'billingProfile',
    'complianceItem',
    'receipt',
    'costSavings',
  ];

  models.forEach(model => {
    mockPrisma[model] = {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
      upsert: jest.fn(),
      aggregate: jest.fn(),
      groupBy: jest.fn(),
    };
  });

  // Mock Prisma client methods
  mockPrisma.$connect = jest.fn().mockResolvedValue(undefined);
  mockPrisma.$disconnect = jest.fn().mockResolvedValue(undefined);
  mockPrisma.$transaction = jest.fn();
  mockPrisma.$queryRaw = jest.fn();
  mockPrisma.$executeRaw = jest.fn();
  mockPrisma.$executeRawUnsafe = jest.fn();

  return mockPrisma as Partial<PrismaClient>;
}

/**
 * Reset all Prisma mocks
 */
export function resetPrismaMocks(mockPrisma: any): void {
  Object.keys(mockPrisma).forEach(key => {
    if (mockPrisma[key] && typeof mockPrisma[key] === 'object') {
      if (typeof mockPrisma[key].findMany === 'function') {
        // It's a model mock
        Object.keys(mockPrisma[key]).forEach(method => {
          if (jest.isMockFunction(mockPrisma[key][method])) {
            mockPrisma[key][method].mockReset();
          }
        });
      } else if (jest.isMockFunction(mockPrisma[key])) {
        // It's a Prisma client method
        mockPrisma[key].mockReset();
      }
    }
  });
}

