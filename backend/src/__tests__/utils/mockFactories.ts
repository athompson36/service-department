/**
 * Mock Factories
 * 
 * Factory functions for creating mock data
 */

import { Customer, Job, Part, Supplier, User, Quote, Invoice } from '@prisma/client';

/**
 * Create a mock customer
 */
export function createMockCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: `customer-${Date.now()}`,
    name: 'Test Customer',
    phone: '555-1234',
    primaryEmail: 'test@example.com',
    secondaryEmail: null,
    address: null,
    city: null,
    state: null,
    zipCode: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Customer;
}

/**
 * Create a mock job
 */
export function createMockJob(overrides: Partial<Job> = {}): Job {
  return {
    id: `job-${Date.now()}`,
    jobNumber: 'JOB-001',
    customerId: 'customer-1',
    status: 'pending',
    description: 'Test job description',
    location: null,
    scheduledDate: null,
    completedDate: null,
    totalCost: null,
    totalRevenue: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Job;
}

/**
 * Create a mock part
 */
export function createMockPart(overrides: Partial<Part> = {}): Part {
  return {
    id: `part-${Date.now()}`,
    name: 'Test Part',
    description: 'Test part description',
    category: 'Electrical',
    unit: 'each',
    cost: 10.00,
    price: 15.00,
    isCommon: false,
    isTruckStock: false,
    supplierId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Part;
}

/**
 * Create a mock supplier
 */
export function createMockSupplier(overrides: Partial<Supplier> = {}): Supplier {
  return {
    id: `supplier-${Date.now()}`,
    name: 'Test Supplier',
    contactName: null,
    contactEmail: null,
    contactPhone: null,
    address: null,
    city: null,
    state: null,
    zipCode: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Supplier;
}

/**
 * Create a mock user
 */
export function createMockUser(overrides: Partial<User> = {}): User {
  return {
    id: `user-${Date.now()}`,
    email: 'test@example.com',
    username: 'testuser',
    role: 'staff',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as User;
}

/**
 * Create a mock quote
 */
export function createMockQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: `quote-${Date.now()}`,
    quoteNumber: 'QUOTE-001',
    jobId: 'job-1',
    customerId: 'customer-1',
    status: 'draft',
    subtotal: 100.00,
    tax: 10.00,
    total: 110.00,
    expiresAt: null,
    approvedAt: null,
    sentAt: null,
    acceptedAt: null,
    rejectedAt: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Quote;
}

/**
 * Create a mock invoice
 */
export function createMockInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: `invoice-${Date.now()}`,
    invoiceNumber: 'INV-001',
    jobId: 'job-1',
    customerId: 'customer-1',
    quoteId: null,
    status: 'draft',
    subtotal: 100.00,
    tax: 10.00,
    total: 110.00,
    paidAmount: 0.00,
    paidAt: null,
    dueDate: null,
    approvedAt: null,
    sentAt: null,
    voidedAt: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Invoice;
}

/**
 * Create multiple mock entities
 */
export function createMockEntities<T>(
  factory: () => T,
  count: number = 3
): T[] {
  return Array.from({ length: count }, () => factory());
}

