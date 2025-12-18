/**
 * Billing Validation Utilities
 * Functions to validate billing email requirements
 */

import { Job, Quote } from '../types';
import { billingProfileService, BillingProfile } from '../services/billingProfileService';

export interface BillingEmailCheckResult {
  hasEmail: boolean;
  billingProfile?: BillingProfile;
  message?: string;
}

/**
 * Check if a job has a billing profile with an email
 */
export async function checkJobBillingEmail(job: Job): Promise<BillingEmailCheckResult> {
  try {
    // First, try to get billing profiles for the customer
    const billingProfiles = await billingProfileService.getCustomerBillingProfiles(job.customerId);
    
    // Check if there's a default billing profile with email
    const defaultProfile = billingProfiles.find(p => p.isDefault);
    if (defaultProfile && defaultProfile.billingEmail) {
      return {
        hasEmail: true,
        billingProfile: defaultProfile,
      };
    }

    // Check if any billing profile has an email
    const profileWithEmail = billingProfiles.find(p => p.billingEmail);
    if (profileWithEmail) {
      return {
        hasEmail: true,
        billingProfile: profileWithEmail,
      };
    }

    // No billing profile with email found
    return {
      hasEmail: false,
      message: 'No billing email found. Please add a billing email to the customer\'s billing profile before generating quotes or invoices.',
    };
  } catch (error) {
    console.error('Error checking billing email:', error);
    return {
      hasEmail: false,
      message: 'Unable to verify billing email. Please ensure a billing profile with an email exists.',
    };
  }
}

/**
 * Check if a quote has a billing profile with an email
 */
export function checkQuoteBillingEmail(quote: Quote): BillingEmailCheckResult {
  if (!quote.billingProfile) {
    return {
      hasEmail: false,
      message: 'No billing profile assigned to this quote. Please ensure the job has a billing profile with an email.',
    };
  }

  const billingProfile = quote.billingProfile as BillingProfile;
  if (!billingProfile.billingEmail) {
    return {
      hasEmail: false,
      billingProfile,
      message: 'The billing profile for this quote does not have an email address. Please add a billing email before generating invoices.',
    };
  }

  return {
    hasEmail: true,
    billingProfile,
  };
}









