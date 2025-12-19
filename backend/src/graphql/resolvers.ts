/**
 * GraphQL Resolvers
 * Implements the GraphQL schema resolvers
 */

import { GraphQLResolveInfo } from 'graphql';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../middleware/auth';

const resolverLogger = logger.withContext('GraphQLResolvers');

export interface GraphQLContext {
  req: AuthenticatedRequest;
  user?: {
    id: string;
    role: string;
  };
}

/**
 * Query Resolvers
 */
export const queryResolvers = {
  // Jobs
  jobs: async (
    _parent: any,
    args: { limit?: number; offset?: number; status?: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching jobs', args);

    const where: any = {};
    if (args.status) {
      where.status = args.status;
    }

    const jobs = await prisma.job.findMany({
      where,
      include: {
        customer: true,
        quotes: true,
        invoices: true,
      },
      take: args.limit || 50,
      skip: args.offset || 0,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return jobs;
  },

  job: async (_parent: any, args: { id: string }, context: GraphQLContext) => {
    resolverLogger.debug('GraphQL: Fetching job', { id: args.id });

    const job = await prisma.job.findUnique({
      where: { id: args.id },
      include: {
        customer: true,
        quotes: true,
        invoices: true,
      },
    });

    if (!job) {
      throw new Error(`Job ${args.id} not found`);
    }

    return job;
  },

  // Customers
  customers: async (
    _parent: any,
    args: { limit?: number; offset?: number },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching customers', args);

    const customers = await prisma.customer.findMany({
      include: {
        jobs: {
          take: 10,
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
      take: args.limit || 50,
      skip: args.offset || 0,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return customers;
  },

  customer: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching customer', { id: args.id });

    const customer = await prisma.customer.findUnique({
      where: { id: args.id },
      include: {
        jobs: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!customer) {
      throw new Error(`Customer ${args.id} not found`);
    }

    return customer;
  },

  // Quotes
  quotes: async (
    _parent: any,
    args: { limit?: number; offset?: number; status?: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching quotes', args);

    const where: any = {};
    if (args.status) {
      where.status = args.status;
    }

    const quotes = await prisma.quote.findMany({
      where,
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
      take: args.limit || 50,
      skip: args.offset || 0,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return quotes;
  },

  quote: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching quote', { id: args.id });

    const quote = await prisma.quote.findUnique({
      where: { id: args.id },
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    if (!quote) {
      throw new Error(`Quote ${args.id} not found`);
    }

    return quote;
  },

  // Invoices
  invoices: async (
    _parent: any,
    args: { limit?: number; offset?: number; status?: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching invoices', args);

    const where: any = {};
    if (args.status) {
      where.status = args.status;
    }

    const invoices = await prisma.invoice.findMany({
      where,
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
      take: args.limit || 50,
      skip: args.offset || 0,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return invoices;
  },

  invoice: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching invoice', { id: args.id });

    const invoice = await prisma.invoice.findUnique({
      where: { id: args.id },
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new Error(`Invoice ${args.id} not found`);
    }

    return invoice;
  },

  // Employees
  employees: async (
    _parent: any,
    args: { limit?: number; offset?: number },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching employees', args);

    const employees = await prisma.employee.findMany({
      take: args.limit || 50,
      skip: args.offset || 0,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return employees;
  },

  employee: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching employee', { id: args.id });

    const employee = await prisma.employee.findUnique({
      where: { id: args.id },
    });

    if (!employee) {
      throw new Error(`Employee ${args.id} not found`);
    }

    return employee;
  },

  // Parts
  parts: async (
    _parent: any,
    args: { limit?: number; offset?: number; search?: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching parts', args);

    const where: any = {};
    if (args.search) {
      where.OR = [
        { name: { contains: args.search, mode: 'insensitive' } },
        { description: { contains: args.search, mode: 'insensitive' } },
      ];
    }

    const parts = await prisma.part.findMany({
      where,
      take: args.limit || 50,
      skip: args.offset || 0,
      orderBy: {
        name: 'asc',
      },
    });

    return parts;
  },

  part: async (_parent: any, args: { id: string }, context: GraphQLContext) => {
    resolverLogger.debug('GraphQL: Fetching part', { id: args.id });

    const part = await prisma.part.findUnique({
      where: { id: args.id },
    });

    if (!part) {
      throw new Error(`Part ${args.id} not found`);
    }

    return part;
  },

  // Suppliers
  suppliers: async (
    _parent: any,
    args: { limit?: number; offset?: number },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching suppliers', args);

    const suppliers = await prisma.supplier.findMany({
      take: args.limit || 50,
      skip: args.offset || 0,
      orderBy: {
        name: 'asc',
      },
    });

    return suppliers;
  },

  supplier: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Fetching supplier', { id: args.id });

    const supplier = await prisma.supplier.findUnique({
      where: { id: args.id },
    });

    if (!supplier) {
      throw new Error(`Supplier ${args.id} not found`);
    }

    return supplier;
  },

  // Dashboard Stats
  dashboardStats: async (_parent: any, _args: any, context: GraphQLContext) => {
    resolverLogger.debug('GraphQL: Fetching dashboard stats');

    const [
      totalJobs,
      activeJobs,
      totalCustomers,
      totalRevenue,
      pendingInvoices,
      totalEmployees,
    ] = await Promise.all([
      prisma.job.count(),
      prisma.job.count({ where: { status: { in: ['scheduled', 'working'] } } }),
      prisma.customer.count(),
      prisma.invoice.aggregate({
        _sum: { total: true },
        where: { status: 'paid' },
      }),
      prisma.invoice.count({ where: { status: { not: 'paid' } } }),
      prisma.employee.count(),
    ]);

    return {
      totalJobs,
      activeJobs,
      totalCustomers,
      totalRevenue: Number(totalRevenue._sum.total || 0),
      pendingInvoices,
      totalEmployees,
    };
  },
};

/**
 * Mutation Resolvers
 */
export const mutationResolvers = {
  // Jobs
  createJob: async (
    _parent: any,
    args: { input: any },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Creating job', args.input);

    const job = await prisma.job.create({
      data: args.input,
      include: {
        customer: true,
      },
    });

    return job;
  },

  updateJob: async (
    _parent: any,
    args: { id: string; input: any },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Updating job', { id: args.id, input: args.input });

    const job = await prisma.job.update({
      where: { id: args.id },
      data: args.input,
      include: {
        customer: true,
      },
    });

    return job;
  },

  deleteJob: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Deleting job', { id: args.id });

    await prisma.job.delete({
      where: { id: args.id },
    });

    return true;
  },

  // Customers
  createCustomer: async (
    _parent: any,
    args: { input: any },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Creating customer', args.input);

    const customer = await prisma.customer.create({
      data: args.input,
    });

    return customer;
  },

  updateCustomer: async (
    _parent: any,
    args: { id: string; input: any },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Updating customer', { id: args.id, input: args.input });

    const customer = await prisma.customer.update({
      where: { id: args.id },
      data: args.input,
    });

    return customer;
  },

  deleteCustomer: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Deleting customer', { id: args.id });

    await prisma.customer.delete({
      where: { id: args.id },
    });

    return true;
  },

  // Quotes
  createQuote: async (
    _parent: any,
    args: { input: any },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Creating quote', args.input);

    const quote = await prisma.quote.create({
      data: args.input,
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    return quote;
  },

  approveQuote: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Approving quote', { id: args.id });

    const quote = await prisma.quote.update({
      where: { id: args.id },
      data: { status: 'approved' },
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    return quote;
  },

  rejectQuote: async (
    _parent: any,
    args: { id: string },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Rejecting quote', { id: args.id });

    const quote = await prisma.quote.update({
      where: { id: args.id },
      data: { status: 'rejected' },
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    return quote;
  },

  // Invoices
  createInvoice: async (
    _parent: any,
    args: { input: any },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Creating invoice', args.input);

    const invoice = await prisma.invoice.create({
      data: args.input,
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    return invoice;
  },

  markInvoicePaid: async (
    _parent: any,
    args: { id: string; amount: number },
    context: GraphQLContext
  ) => {
    resolverLogger.debug('GraphQL: Marking invoice paid', { id: args.id, amount: args.amount });

    const invoice = await prisma.invoice.update({
      where: { id: args.id },
      data: {
        status: 'paid',
        paidAmount: args.amount,
        paidAt: new Date(),
      },
      include: {
        job: {
          include: {
            customer: true,
          },
        },
      },
    });

    return invoice;
  },
};

/**
 * Subscription Resolvers (placeholder - would require WebSocket/SSE)
 */
export const subscriptionResolvers = {
  jobUpdated: {
    subscribe: () => {
      // Placeholder - would require WebSocket/SSE implementation
      throw new Error('Subscriptions not yet implemented');
    },
  },
  invoiceUpdated: {
    subscribe: () => {
      throw new Error('Subscriptions not yet implemented');
    },
  },
  quoteUpdated: {
    subscribe: () => {
      throw new Error('Subscriptions not yet implemented');
    },
  },
};

/**
 * Combined resolvers
 */
export const resolvers = {
  Query: queryResolvers,
  Mutation: mutationResolvers,
  Subscription: subscriptionResolvers,
};

