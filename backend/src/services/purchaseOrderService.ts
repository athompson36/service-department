/**
 * Purchase Order Service
 * 
 * Handles purchase order generation, tracking, and business rules
 */

import prisma from '../lib/prisma';

/**
 * Generate PO number (e.g., PO24-066 or sequential like PO-001)
 */
export async function generatePONumber(jobId?: string): Promise<string> {
  // If job has a job number, use it as base (e.g., 24-066 -> PO24-066)
  if (jobId) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { jobNumber: true },
    });

    if (job && job.jobNumber) {
      return `PO${job.jobNumber}`;
    }
  }

  // Otherwise, generate based on year and sequence
  const year = new Date().getFullYear().toString().slice(-2);
  const existingPOs = await prisma.purchaseOrder.count({
    where: {
      poNumber: {
        startsWith: `PO${year}-`,
      },
    },
  });

  const sequence = String(existingPOs + 1).padStart(3, '0');
  return `PO${year}-${sequence}`;
}

/**
 * Calculate total cost for a purchase order from line items
 */
export function calculatePOTotal(lineItems: Array<{ quantity: number; unitCost: number }>): number {
  return lineItems.reduce((total, item) => {
    return total + (item.quantity * item.unitCost);
  }, 0);
}










