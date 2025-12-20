/**
 * Enhanced Customer Intake Form Service
 * Improved intake form processing with duplicate detection, auto-fill, and validation
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { findPotentialDuplicates } from './customerSearchService';
import { validatePhone, validateEmail, validateAddress } from '../utils/validation';

const intakeLogger = logger.withContext('IntakeFormService');

export interface IntakeFormData {
  // Contact info
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  // Job site address
  jobSiteAddressLine1: string;
  jobSiteAddressLine2?: string;
  jobSiteCity: string;
  jobSiteState: string;
  jobSitePostalCode: string;
  jobSiteCountry?: string;
  // Billing info
  billingName?: string;
  billingAddressLine1?: string;
  billingAddressLine2?: string;
  billingCity?: string;
  billingState?: string;
  billingPostalCode?: string;
  billingCountry?: string;
  billingEmail?: string;
  billingPhone?: string;
  // Optional
  businessCardImageUrl?: string;
  customerId?: string; // If existing customer
  notes?: string;
}

export interface IntakeFormValidation {
  isValid: boolean;
  errors: Array<{ field: string; message: string }>;
  warnings: Array<{ field: string; message: string }>;
  duplicates?: Array<{
    customerId: string;
    customerName: string;
    matchReason: string;
  }>;
}

export interface IntakeFormResult {
  success: boolean;
  customerId: string;
  jobId?: string;
  isNewCustomer: boolean;
  isDuplicate: boolean;
  duplicateCustomers?: Array<{
    customerId: string;
    customerName: string;
    matchReason: string;
  }>;
  message: string;
}

/**
 * Validate intake form data
 */
export async function validateIntakeForm(
  data: IntakeFormData
): Promise<IntakeFormValidation> {
  intakeLogger.debug('Validating intake form', { hasCustomerId: !!data.customerId });

  const errors: Array<{ field: string; message: string }> = [];
  const warnings: Array<{ field: string; message: string }> = [];

  // Required fields
  if (!data.contactName || data.contactName.trim().length === 0) {
    errors.push({ field: 'contactName', message: 'Contact name is required' });
  }

  if (!data.contactPhone || data.contactPhone.trim().length === 0) {
    errors.push({ field: 'contactPhone', message: 'Contact phone is required' });
  } else if (!validatePhone(data.contactPhone)) {
    errors.push({ field: 'contactPhone', message: 'Invalid phone format' });
  }

  if (data.contactEmail && !validateEmail(data.contactEmail)) {
    errors.push({ field: 'contactEmail', message: 'Invalid email format' });
  }

  // Job site address validation
  const jobSiteValidation = validateAddress({
    line1: data.jobSiteAddressLine1,
    line2: data.jobSiteAddressLine2,
    city: data.jobSiteCity,
    state: data.jobSiteState,
    postalCode: data.jobSitePostalCode,
  });

  if (!jobSiteValidation.isValid) {
    jobSiteValidation.errors?.forEach((error: any) => {
      errors.push({ field: `jobSite${error.field}`, message: error.message });
    });
  }

  // Billing address validation (if provided)
  if (data.billingAddressLine1) {
    const billingValidation = validateAddress({
      line1: data.billingAddressLine1,
      line2: data.billingAddressLine2,
      city: data.billingCity || '',
      state: data.billingState || '',
      postalCode: data.billingPostalCode || '',
    });

    if (!billingValidation.isValid) {
      billingValidation.errors?.forEach((error: any) => {
        errors.push({ field: `billing${error.field}`, message: error.message });
      });
    }
  }

  if (data.billingEmail && !validateEmail(data.billingEmail)) {
    errors.push({ field: 'billingEmail', message: 'Invalid billing email format' });
  }

  if (data.billingPhone && !validatePhone(data.billingPhone)) {
    errors.push({ field: 'billingPhone', message: 'Invalid billing phone format' });
  }

  // Check for potential duplicates (only if not existing customer)
  let duplicates: Array<{ customerId: string; customerName: string; matchReason: string }> | undefined;
  if (!data.customerId) {
    const potentialDuplicates = await findPotentialDuplicates(
      data.contactName,
      data.contactPhone,
      data.contactEmail
    );

    if (potentialDuplicates.length > 0) {
      duplicates = potentialDuplicates.map(dup => ({
        customerId: dup.id,
        customerName: dup.name,
        matchReason: [
          dup.name === data.contactName ? 'Name' : null,
          dup.phone === data.contactPhone ? 'Phone' : null,
          dup.primaryEmail === data.contactEmail ? 'Email' : null,
        ].filter(Boolean).join(', ') || 'Similar',
      }));

      warnings.push({
        field: 'customer',
        message: `Potential duplicate customers found: ${duplicates.map(d => d.customerName).join(', ')}`,
      });
    }
  }

  // Warnings
  if (!data.contactEmail) {
    warnings.push({ field: 'contactEmail', message: 'Email is recommended for better communication' });
  }

  if (!data.billingName || !data.billingAddressLine1) {
    warnings.push({ field: 'billing', message: 'Billing information is recommended' });
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    duplicates,
  };
}

/**
 * Process intake form submission
 */
export async function processIntakeForm(
  data: IntakeFormData,
  options?: {
    createJob?: boolean;
    skipDuplicateCheck?: boolean;
  }
): Promise<IntakeFormResult> {
  intakeLogger.debug('Processing intake form', { hasCustomerId: !!data.customerId, options });

  // Validate form
  const validation = await validateIntakeForm(data);
  if (!validation.isValid) {
    throw new Error(`Validation failed: ${validation.errors.map(e => e.message).join(', ')}`);
  }

  // Check for duplicates if not skipping
  const isDuplicate = !options?.skipDuplicateCheck && (validation.duplicates?.length || 0) > 0;

  // Find or create customer
  let customer;
  let isNewCustomer = false;

  if (data.customerId) {
    customer = await prisma.customer.findUnique({
      where: { id: data.customerId },
    });
    if (!customer) {
      throw new Error(`Customer ${data.customerId} not found`);
    }
  } else {
    // Check if customer already exists
    const existing = await prisma.customer.findFirst({
      where: {
        OR: [
          { phone: data.contactPhone },
          ...(data.contactEmail ? [{ primaryEmail: data.contactEmail }] : []),
        ],
      },
    });

    if (existing) {
      customer = existing;
    } else {
      // Create new customer
      customer = await prisma.customer.create({
        data: {
          name: data.contactName,
          phone: data.contactPhone,
          primaryEmail: data.contactEmail || null,
          notes: data.notes || null,
        },
      });
      isNewCustomer = true;
    }
  }

  // Create or update billing profile
  let billingProfile;
  if (data.billingName && data.billingAddressLine1) {
    billingProfile = await prisma.billingProfile.upsert({
      where: {
        customerId_label: {
          customerId: customer.id,
          label: 'Default',
        },
      },
      create: {
        customerId: customer.id,
        label: 'Default',
        billingName: data.billingName,
        billingAddressLine1: data.billingAddressLine1,
        billingAddressLine2: data.billingAddressLine2 || null,
        city: data.billingCity || '',
        state: data.billingState || '',
        postalCode: data.billingPostalCode || '',
        country: data.billingCountry || 'USA',
        billingEmail: data.billingEmail || null,
        billingPhone: data.billingPhone || null,
        isDefault: true,
      },
      update: {
        billingName: data.billingName,
        billingAddressLine1: data.billingAddressLine1,
        billingAddressLine2: data.billingAddressLine2 || null,
        city: data.billingCity || '',
        state: data.billingState || '',
        postalCode: data.billingPostalCode || '',
        country: data.billingCountry || 'USA',
        billingEmail: data.billingEmail || null,
        billingPhone: data.billingPhone || null,
      },
    });
  }

  // Create job if requested
  let jobId: string | undefined;
  if (options?.createJob) {
    const job = await prisma.job.create({
      data: {
        customerId: customer.id,
        billingProfileId: billingProfile?.id || null,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        contactEmail: data.contactEmail || null,
        jobSiteAddressLine1: data.jobSiteAddressLine1,
        jobSiteAddressLine2: data.jobSiteAddressLine2 || null,
        city: data.jobSiteCity,
        state: data.jobSiteState,
        postalCode: data.jobSitePostalCode,
        country: data.jobSiteCountry || 'USA',
        notes: data.notes || null,
        status: 'lead',
      },
    });
    jobId = job.id;
  }

  intakeLogger.info('Intake form processed', {
    customerId: customer.id,
    isNewCustomer,
    isDuplicate,
    jobId,
  });

  return {
    success: true,
    customerId: customer.id,
    jobId,
    isNewCustomer,
    isDuplicate,
    duplicateCustomers: validation.duplicates,
    message: isNewCustomer
      ? 'New customer created successfully'
      : 'Customer information updated',
  };
}

/**
 * Auto-fill intake form from existing customer
 */
export async function autoFillIntakeForm(
  customerId: string
): Promise<Partial<IntakeFormData>> {
  intakeLogger.debug('Auto-filling intake form', { customerId });

  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: {
      billingProfiles: {
        where: {
          isDefault: true,
        },
        take: 1,
      },
      jobs: {
        orderBy: {
          createdAt: 'desc',
        },
        take: 1,
      },
    },
  });

  if (!customer) {
    throw new Error(`Customer ${customerId} not found`);
  }

  const defaultBilling = customer.billingProfiles[0];
  const lastJob = customer.jobs[0];

  return {
    contactName: customer.name,
    contactPhone: customer.phone || '',
    contactEmail: customer.primaryEmail || undefined,
    billingName: defaultBilling?.billingName || undefined,
    billingAddressLine1: defaultBilling?.billingAddressLine1 || undefined,
    billingAddressLine2: defaultBilling?.billingAddressLine2 || undefined,
    billingCity: defaultBilling?.city || undefined,
    billingState: defaultBilling?.state || undefined,
    billingPostalCode: defaultBilling?.postalCode || undefined,
    billingCountry: defaultBilling?.country || undefined,
    billingEmail: defaultBilling?.billingEmail || undefined,
    billingPhone: defaultBilling?.billingPhone || undefined,
    jobSiteAddressLine1: lastJob?.jobSiteAddressLine1 || undefined,
    jobSiteAddressLine2: lastJob?.jobSiteAddressLine2 || undefined,
    jobSiteCity: lastJob?.city || undefined,
    jobSiteState: lastJob?.state || undefined,
    jobSitePostalCode: lastJob?.postalCode || undefined,
    jobSiteCountry: lastJob?.country || undefined,
    customerId: customer.id,
  };
}

