/**
 * Enhanced Customer Search Service
 * Advanced customer search with filters, fuzzy matching, and suggestions
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const searchLogger = logger.withContext('CustomerSearchService');

export interface CustomerSearchResult {
  id: string;
  name: string;
  phone?: string;
  primaryEmail?: string;
  address?: string;
  jobCount: number;
  lastJobDate?: Date;
  totalRevenue?: number;
  matchScore?: number; // For fuzzy matching
}

export interface CustomerSearchOptions {
  query?: string;
  phone?: string;
  email?: string;
  hasJobs?: boolean;
  minJobCount?: number;
  lastJobAfter?: Date;
  lastJobBefore?: Date;
  minRevenue?: number;
  maxRevenue?: number;
  city?: string;
  state?: string;
  limit?: number;
  fuzzy?: boolean; // Enable fuzzy matching
}

/**
 * Search customers with advanced filters
 */
export async function searchCustomers(
  options: CustomerSearchOptions = {}
): Promise<CustomerSearchResult[]> {
  searchLogger.debug('Searching customers', { options });

  const where: any = {};

  // Text search (name, phone, email)
  if (options.query) {
    const query = options.query.trim();
    
    if (options.fuzzy) {
      // Fuzzy matching - search in multiple fields
      where.OR = [
        { name: { contains: query, mode: 'insensitive' } },
        { phone: { contains: query, mode: 'insensitive' } },
        { primaryEmail: { contains: query, mode: 'insensitive' } },
        { notes: { contains: query, mode: 'insensitive' } },
      ];
    } else {
      // Exact/prefix matching
      where.OR = [
        { name: { startsWith: query, mode: 'insensitive' } },
        { phone: { contains: query, mode: 'insensitive' } },
        { primaryEmail: { contains: query, mode: 'insensitive' } },
      ];
    }
  }

  // Phone search
  if (options.phone) {
    where.phone = { contains: options.phone, mode: 'insensitive' };
  }

  // Email search
  if (options.email) {
    where.primaryEmail = { contains: options.email, mode: 'insensitive' };
  }

  // Get customers with job counts
  const customers = await prisma.customer.findMany({
    where,
    include: {
      jobs: {
        select: {
          id: true,
          createdAt: true,
          invoices: {
            where: {
              status: { in: ['sent', 'paid'] },
            },
            select: {
              total: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      },
      billingProfiles: {
        select: {
          city: true,
          state: true,
        },
      },
    },
    take: options.limit || 50,
    orderBy: {
      createdAt: 'desc',
    },
  });

  // Process and filter results
  const results: CustomerSearchResult[] = [];

  for (const customer of customers) {
    const jobCount = customer.jobs.length;
    const lastJob = customer.jobs[0];
    const totalRevenue = customer.jobs.reduce((sum: any, job: any) =>
      sum + job.invoices.reduce((s: any, inv: any) => s + Number(inv.total), 0), 0
    );

    // Apply filters
    if (options.hasJobs !== undefined && (jobCount > 0) !== options.hasJobs) {
      continue;
    }

    if (options.minJobCount !== undefined && jobCount < options.minJobCount) {
      continue;
    }

    if (options.lastJobAfter && (!lastJob || lastJob.createdAt < options.lastJobAfter)) {
      continue;
    }

    if (options.lastJobBefore && lastJob && lastJob.createdAt > options.lastJobBefore) {
      continue;
    }

    if (options.minRevenue !== undefined && totalRevenue < options.minRevenue) {
      continue;
    }

    if (options.maxRevenue !== undefined && totalRevenue > options.maxRevenue) {
      continue;
    }

    // Check city/state from billing profiles
    if (options.city || options.state) {
      const hasMatchingLocation = customer.billingProfiles.some((profile: any) =>
        (!options.city || profile.city?.toLowerCase() === options.city.toLowerCase()) &&
        (!options.state || profile.state?.toLowerCase() === options.state.toLowerCase())
      );
      if (!hasMatchingLocation) {
        continue;
      }
    }

    // Calculate match score for fuzzy matching
    let matchScore = 1.0;
    if (options.query && options.fuzzy) {
      const query = options.query.toLowerCase();
      const name = customer.name.toLowerCase();
      
      if (name === query) {
        matchScore = 1.0;
      } else if (name.startsWith(query)) {
        matchScore = 0.9;
      } else if (name.includes(query)) {
        matchScore = 0.7;
      } else {
        matchScore = 0.5; // Partial match
      }
    }

    results.push({
      id: customer.id,
      name: customer.name,
      phone: customer.phone || undefined,
      primaryEmail: customer.primaryEmail || undefined,
      address: customer.billingProfiles[0] 
        ? `${customer.billingProfiles[0].city || ''}, ${customer.billingProfiles[0].state || ''}`.trim()
        : undefined,
      jobCount,
      lastJobDate: lastJob?.createdAt || undefined,
      totalRevenue: totalRevenue > 0 ? totalRevenue : undefined,
      matchScore,
    });
  }

  // Sort by match score if fuzzy matching
  if (options.fuzzy && options.query) {
    results.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
  }

  searchLogger.info('Customer search completed', {
    query: options.query,
    resultCount: results.length,
  });

  return results;
}

/**
 * Get customer suggestions (for autocomplete)
 */
export async function getCustomerSuggestions(
  query: string,
  limit: number = 10
): Promise<Array<{
  id: string;
  name: string;
  phone?: string;
  primaryEmail?: string;
  displayText: string;
}>> {
  searchLogger.debug('Getting customer suggestions', { query, limit });

  if (!query || query.length < 2) {
    return [];
  }

  const customers = await prisma.customer.findMany({
    where: {
      OR: [
        { name: { contains: query, mode: 'insensitive' } },
        { phone: { contains: query, mode: 'insensitive' } },
        { primaryEmail: { contains: query, mode: 'insensitive' } },
      ],
    },
    take: limit,
    orderBy: {
      createdAt: 'desc',
    },
    select: {
      id: true,
      name: true,
      phone: true,
      primaryEmail: true,
    },
  });

  return customers.map((customer: any) => ({
    id: customer.id,
    name: customer.name,
    phone: customer.phone || undefined,
    primaryEmail: customer.primaryEmail || undefined,
    displayText: `${customer.name}${customer.phone ? ` - ${customer.phone}` : ''}${customer.primaryEmail ? ` (${customer.primaryEmail})` : ''}`,
  }));
}

/**
 * Find potential duplicate customers
 */
export async function findPotentialDuplicates(
  name?: string,
  phone?: string,
  email?: string
): Promise<CustomerSearchResult[]> {
  searchLogger.debug('Finding potential duplicates', { name, phone, email });

  if (!name && !phone && !email) {
    return [];
  }

  const where: any = {
    OR: [],
  };

  if (name) {
    where.OR.push({ name: { contains: name, mode: 'insensitive' } });
  }

  if (phone) {
    // Normalize phone (remove formatting)
    const normalizedPhone = phone.replace(/\D/g, '');
    where.OR.push({ phone: { contains: normalizedPhone, mode: 'insensitive' } });
  }

  if (email) {
    where.OR.push({ primaryEmail: { contains: email, mode: 'insensitive' } });
  }

  if (where.OR.length === 0) {
    return [];
  }

  const customers = await prisma.customer.findMany({
    where,
    include: {
      jobs: {
        select: {
          id: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      },
    },
    take: 20,
  });

  return customers.map((customer: any) => ({
    id: customer.id,
    name: customer.name,
    phone: customer.phone || undefined,
    primaryEmail: customer.primaryEmail || undefined,
    jobCount: customer.jobs.length,
    lastJobDate: customer.jobs[0]?.createdAt || undefined,
  }));
}

/**
 * Get recent customers
 */
export async function getRecentCustomers(
  limit: number = 10,
  days: number = 30
): Promise<CustomerSearchResult[]> {
  searchLogger.debug('Getting recent customers', { limit, days });

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);

  const customers = await prisma.customer.findMany({
    where: {
      jobs: {
        some: {
          createdAt: {
            gte: cutoffDate,
          },
        },
      },
    },
    include: {
      jobs: {
        select: {
          id: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      },
    },
    take: limit,
    orderBy: {
      updatedAt: 'desc',
    },
  });

  return customers.map((customer: any) => ({
    id: customer.id,
    name: customer.name,
    phone: customer.phone || undefined,
    primaryEmail: customer.primaryEmail || undefined,
    jobCount: customer.jobs.length,
    lastJobDate: customer.jobs[0]?.createdAt || undefined,
  }));
}

