/**
 * Job Assignment Automation Service
 * Automatically assigns employees to jobs based on rules, availability, and skills
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { sendNotification } from './unifiedNotificationService';
import { checkSchedulingConflicts } from './schedulingConflictService';

const automationLogger = logger.withContext('JobAssignmentAutomation');

export interface AssignmentRule {
  id: string;
  name: string;
  enabled: boolean;
  priority: number; // Higher priority rules are evaluated first
  conditions: {
    jobStatus?: string[];
    jobCategory?: string[];
    customerType?: string[];
    requiredSkills?: string[];
    maxDistance?: number; // miles
    preferredEmployees?: string[]; // employee IDs
    excludedEmployees?: string[]; // employee IDs
  };
  actions: {
    assignEmployees?: {
      count: number;
      roles?: string[]; // 'lead', 'helper', 'supervisor'
      skills?: string[];
    };
    notifyEmployees?: boolean;
    notifyCustomer?: boolean;
  };
}

export interface AutoAssignmentResult {
  jobId: string;
  assigned: boolean;
  assignedEmployees: Array<{
    employeeId: string;
    role?: string;
  }>;
  conflicts: string[];
  reason?: string;
}

/**
 * Default assignment rules
 */
const DEFAULT_ASSIGNMENT_RULES: AssignmentRule[] = [
  {
    id: 'default_lead_assignment',
    name: 'Default Lead Assignment',
    enabled: true,
    priority: 100,
    conditions: {
      jobStatus: ['scheduled', 'working'],
    },
    actions: {
      assignEmployees: {
        count: 1,
        roles: ['lead'],
      },
      notifyEmployees: true,
    },
  },
];

/**
 * Automatically assign employees to a job
 */
export async function autoAssignEmployeesToJob(
  jobId: string,
  rules?: AssignmentRule[]
): Promise<AutoAssignmentResult> {
  automationLogger.debug('Auto-assigning employees to job', { jobId });

  try {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        customer: true,
        assignments: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                role: true,
              },
            },
          },
        },
      },
    });

    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    // Use provided rules or defaults
    const assignmentRules = rules || DEFAULT_ASSIGNMENT_RULES;
    const enabledRules = assignmentRules
      .filter(r => r.enabled)
      .sort((a, b) => b.priority - a.priority);

    const assignedEmployees: Array<{ employeeId: string; role?: string }> = [];
    const conflicts: string[] = [];

    // Check if job already has assignments
    if (job.assignments.length > 0) {
      automationLogger.debug('Job already has assignments', {
        jobId,
        assignmentCount: job.assignments.length,
      });
      return {
        jobId,
        assigned: true,
        assignedEmployees: job.assignments.map((a: any) => ({
          employeeId: a.userId,
          role: a.role || undefined,
        })),
        conflicts: [],
        reason: 'Job already has assignments',
      };
    }

    // Evaluate rules
    for (const rule of enabledRules) {
      // Check conditions
      if (!evaluateRuleConditions(rule, job)) {
        continue;
      }

      // Get available employees
      const availableEmployees = await getAvailableEmployees(job, rule);

      if (availableEmployees.length === 0) {
        conflicts.push(`No available employees match rule: ${rule.name}`);
        continue;
      }

      // Assign employees based on rule actions
      if (rule.actions.assignEmployees) {
        const { count, roles, skills } = rule.actions.assignEmployees;
        const employeesToAssign = availableEmployees.slice(0, count);

        for (let i = 0; i < employeesToAssign.length; i++) {
          const employee = employeesToAssign[i];
          const role = roles && roles[i] ? roles[i] : undefined;

          // Check for scheduling conflicts
          if (job.scheduledFor) {
            const conflictCheck = await checkSchedulingConflicts(
              jobId,
              job.scheduledFor,
              job.scheduledDuration || 0,
              [employee.id]
            );

            if (!conflictCheck.canSchedule) {
              conflicts.push(
                `Employee ${employee.firstName} ${employee.lastName} has scheduling conflicts`
              );
              continue;
            }
          }

          // Create assignment
          try {
            await prisma.jobAssignment.create({
              data: {
                jobId,
                userId: employee.id,
                role: role || null,
                assignedBy: 'system', // System assignment
              },
            });

            assignedEmployees.push({
              employeeId: employee.id,
              role: role || undefined,
            });

            // Notify employee if enabled
            if (rule.actions.notifyEmployees) {
              await sendNotification({
                type: 'job',
                title: 'New Job Assignment',
                message: `You have been assigned to job ${job.jobNumber || jobId} for ${job.customer.name}`,
                recipientId: employee.id,
                recipientEmail: employee.email || undefined,
                recipientPhone: employee.phone || undefined,
                data: {
                  jobId,
                  jobNumber: job.jobNumber,
                  customerName: job.customer.name,
                },
              });
            }
          } catch (error: any) {
            if (error.code === 'P2002') {
              // Duplicate assignment - already assigned
              conflicts.push(`Employee ${employee.firstName} ${employee.lastName} is already assigned`);
            } else {
              throw error;
            }
          }
        }
      }
    }

    const assigned = assignedEmployees.length > 0;

    automationLogger.info('Auto-assignment complete', {
      jobId,
      assigned,
      assignedCount: assignedEmployees.length,
      conflicts: conflicts.length,
    });

    return {
      jobId,
      assigned,
      assignedEmployees,
      conflicts,
      reason: assigned
        ? `Assigned ${assignedEmployees.length} employee(s) based on automation rules`
        : conflicts.join('; '),
    };
  } catch (error) {
    automationLogger.error('Error auto-assigning employees', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Evaluate rule conditions against a job
 */
function evaluateRuleConditions(rule: AssignmentRule, job: any): boolean {
  const { conditions } = rule;

  // Check job status
  if (conditions.jobStatus && !conditions.jobStatus.includes(job.status)) {
    return false;
  }

  // Check job category (if implemented)
  // if (conditions.jobCategory && !conditions.jobCategory.includes(job.category)) {
  //   return false;
  // }

  // Check customer type (if implemented)
  // if (conditions.customerType && !conditions.customerType.includes(job.customer.type)) {
  //   return false;
  // }

  return true;
}

/**
 * Get available employees for a job based on rule conditions
 */
async function getAvailableEmployees(job: any, rule: AssignmentRule): Promise<any[]> {
  const where: any = {
    role: { in: ['employee', 'admin'] }, // Only active employees
    isActive: true,
  };

  // Exclude already assigned employees
  if (job.assignments && job.assignments.length > 0) {
    where.id = {
      notIn: job.assignments.map((a: any) => a.userId),
    };
  }

  // Exclude specific employees
  if (rule.conditions.excludedEmployees && rule.conditions.excludedEmployees.length > 0) {
    if (where.id) {
      where.id.notIn = [
        ...(where.id.notIn || []),
        ...rule.conditions.excludedEmployees,
      ];
    } else {
      where.id = {
        notIn: rule.conditions.excludedEmployees,
      };
    }
  }

  // Prefer specific employees
  const employees = await prisma.user.findMany({
    where,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      role: true,
    },
    orderBy: {
      createdAt: 'desc', // Simple ordering - can be enhanced with availability scoring
    },
  });

  // Sort to prioritize preferred employees
  if (rule.conditions.preferredEmployees && rule.conditions.preferredEmployees.length > 0) {
    employees.sort((a: any, b: any) => {
      const aPreferred = rule.conditions.preferredEmployees!.includes(a.id);
      const bPreferred = rule.conditions.preferredEmployees!.includes(b.id);
      if (aPreferred && !bPreferred) return -1;
      if (!aPreferred && bPreferred) return 1;
      return 0;
    });
  }

  return employees;
}

/**
 * Auto-assign employees to multiple jobs
 */
export async function autoAssignEmployeesToJobs(
  jobIds: string[],
  rules?: AssignmentRule[]
): Promise<Map<string, AutoAssignmentResult>> {
  const results = new Map<string, AutoAssignmentResult>();

  for (const jobId of jobIds) {
    try {
      const result = await autoAssignEmployeesToJob(jobId, rules);
      results.set(jobId, result);
    } catch (error) {
      automationLogger.error('Error auto-assigning to job', error instanceof Error ? error : new Error(String(error)));
      results.set(jobId, {
        jobId,
        assigned: false,
        assignedEmployees: [],
        conflicts: [`Error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      });
    }
  }

  return results;
}

