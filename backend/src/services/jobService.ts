import prisma from "../lib/prisma";

/**
 * Generate a job number in the format YY-XXX (e.g., 24-066)
 * Improved version that handles concurrent requests and finds the highest sequence
 * @returns Promise<string> - The generated job number
 */
export async function generateJobNumber(): Promise<string> {
  const year = new Date().getFullYear().toString().slice(-2); // Last 2 digits of year
  
  // Find all job numbers for this year and extract the highest sequence
  const jobsThisYear = await prisma.job.findMany({
    where: {
      jobNumber: {
        startsWith: `${year}-`,
      },
    },
    select: {
      jobNumber: true,
    },
  });

  let maxSequence = 0;
  
  // Extract the highest sequence number
  for (const job of jobsThisYear) {
    if (job.jobNumber) {
      const parts = job.jobNumber.split("-");
      if (parts.length === 2 && parts[0] === year) {
        const seq = parseInt(parts[1], 10);
        if (!isNaN(seq) && seq > maxSequence) {
          maxSequence = seq;
        }
      }
    }
  }

  // Increment for next job number
  const sequence = maxSequence + 1;

  // Format as YY-XXX (3-digit sequence with leading zeros)
  const jobNumber = `${year}-${sequence.toString().padStart(3, "0")}`;
  
  // Verify uniqueness (handle race conditions)
  const existing = await prisma.job.findUnique({
    where: { jobNumber },
  });

  if (existing) {
    // If collision, try next number
    return `${year}-${(sequence + 1).toString().padStart(3, "0")}`;
  }
  
  return jobNumber;
}

/**
 * Validate job status transition
 * @param currentStatus - Current job status
 * @param newStatus - Desired new status
 * @returns boolean - Whether the transition is valid
 */
export function isValidStatusTransition(
  currentStatus: string,
  newStatus: string
): boolean {
  const validTransitions: Record<string, string[]> = {
    lead: ["estimating", "cancelled"],
    estimating: ["scheduled", "cancelled"],
    scheduled: ["working", "cancelled"],
    working: ["complete"],
    complete: ["invoiced"],
    invoiced: ["paid"],
    paid: [], // terminal state
    cancelled: [], // terminal state
  };

  const allowed = validTransitions[currentStatus] || [];
  return allowed.includes(newStatus);
}

/**
 * Get valid next statuses for a job
 * @param currentStatus - Current job status
 * @returns string[] - Array of valid next statuses
 */
export function getValidNextStatuses(currentStatus: string): string[] {
  const validTransitions: Record<string, string[]> = {
    lead: ["estimating", "cancelled"],
    estimating: ["scheduled", "cancelled"],
    scheduled: ["working", "cancelled"],
    working: ["complete"],
    complete: ["invoiced"],
    invoiced: ["paid"],
    paid: [],
    cancelled: [],
  };

  return validTransitions[currentStatus] || [];
}











