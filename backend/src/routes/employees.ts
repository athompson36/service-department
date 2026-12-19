/**
 * Employee Management Routes
 * Handles employee CRUD, payroll, licensing, time cards, and job assignments
 */

import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { AuthenticatedRequest, authenticateApiKey } from '../middleware/auth';
import { requireAdmin, requireStaff } from '../middleware/authorization';
import { generateApiKey, hashApiKey } from '../middleware/auth';
import { validateId, sanitizeString, validateEmail, validatePhone } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, NotFoundError, ValidationError, ConflictError, ForbiddenError } from '../utils/errors';

export const employeesRouter = Router();
const routeLogger = logger.withContext('EmployeesRoute');

// All routes require authentication and staff/admin role
employeesRouter.use(authenticateApiKey);
employeesRouter.use(requireStaff);

/**
 * GET /api/employees
 * List all employees (admin only for full list, staff can see active employees)
 */
employeesRouter.get('/', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { includeInactive, search } = (req as any).query;
  const isAdmin = req.user?.role === 'admin';
  
  routeLogger.debug('Fetching employees', { includeInactive, search, isAdmin });

  const where: any = {};
  
  // Non-admins can only see active employees
  if (!isAdmin) {
    where.isActive = true;
  } else if (includeInactive !== 'true') {
    where.isActive = true;
  }

  // Search filter
  if (search) {
    const searchTerm = sanitizeString(search as string, 100);
    where.OR = [
      { name: { contains: searchTerm, mode: 'insensitive' } },
      { email: { contains: searchTerm, mode: 'insensitive' } },
      { employeeId: { contains: searchTerm, mode: 'insensitive' } },
    ];
  }

  // Try to fetch with includes, but fall back to basic query if it fails
  let employees;
  try {
    employees = await prisma.user.findMany({
      where,
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            lastUsedAt: true,
            isActive: true,
          },
        },
        licenses: {
          where: { isActive: true },
        },
        _count: {
          select: {
            timeCards: true,
            jobAssignments: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });
  } catch (error: unknown) {
    // If the query fails (e.g., missing columns or relations), try a simpler query
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = (error as any)?.code;
    routeLogger.warn('Failed to fetch employees with includes, trying basic query', { 
      error: errorMessage,
      code: errorCode 
    });
    
    try {
      employees = await prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          employeeId: true,
          isActive: true,
          hireDate: true,
          hourlyRate: true,
          salary: true,
          payType: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: {
          name: 'asc',
        },
      });
    } catch (fallbackError: unknown) {
      // If even the basic query fails, log the error and throw
      const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
      routeLogger.error(
        'Both employee queries failed',
        fallbackError instanceof Error ? fallbackError : new Error(fallbackMessage),
        {
          originalError: errorMessage,
          fallbackError: fallbackMessage,
        }
      );
      throw fallbackError;
    }
  }

  routeLogger.info(`Fetched ${employees.length} employees`);
  res.json({ data: employees });
}));

/**
 * GET /api/employees/:id
 * Get a single employee by ID
 */
employeesRouter.get('/:id', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  const isAdmin = req.user?.role === 'admin';
  const userId = req.user?.id;
  
  routeLogger.debug(`Fetching employee: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid employee ID format');
  }

  // Non-admins can only view their own profile
  if (!isAdmin && id !== userId) {
    throw new ForbiddenError('You can only view your own profile');
  }

    const employee = await prisma.user.findUnique({
      where: { id },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            lastUsedAt: true,
            isActive: true,
          },
        },
        licenses: {
          orderBy: { expirationDate: 'asc' },
        },
        jobAssignments: {
          include: {
            job: {
              select: {
                id: true,
                jobNumber: true,
                status: true,
                customer: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: { assignedAt: 'desc' },
          take: 10, // Recent assignments
        },
        _count: {
          select: {
            timeCards: true,
            jobAssignments: true,
          },
        },
      },
    });

  if (!employee) {
    throw new NotFoundError('Employee', id);
  }

  routeLogger.info(`Fetched employee: ${id}`);
  res.json({ data: employee });
}));

/**
 * POST /api/employees
 * Create a new employee (admin only)
 */
employeesRouter.post('/', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const {
    email,
    name,
    phone,
    role,
    employeeId,
    hireDate,
    hourlyRate,
    salary,
    payType,
    addressLine1,
    addressLine2,
    city,
    state,
    postalCode,
    emergencyContactName,
    emergencyContactPhone,
  } = (req as any).body;
  
  routeLogger.debug('Creating employee', { email, name });

  if (!email || !name) {
    throw new ValidationError('email and name are required');
  }

  // Validate email format
  if (!validateEmail(email)) {
    throw new ValidationError('Invalid email format');
  }

  // Validate phone if provided
  if (phone && !validatePhone(phone)) {
    throw new ValidationError('Invalid phone format');
  }

  if (role && !['admin', 'staff'].includes(role)) {
    throw new ValidationError("role must be 'admin' or 'staff'");
  }

    // Generate API key for the employee
    const apiKey = await generateApiKey();
    const hashedKey = await hashApiKey(apiKey);

    // Create API key record
    const keyRecord = await prisma.apiKey.create({
      data: {
        key: hashedKey,
        name: `${name}'s API Key`,
        rateLimit: 1000,
        isActive: true,
      },
    });

    // Create employee with linked API key
    const employee = await prisma.user.create({
      data: {
        email,
        name,
        phone: phone || null,
        role: role || 'staff',
        apiKeyId: keyRecord.id,
        isActive: true,
        employeeId: employeeId || null,
        hireDate: hireDate ? new Date(hireDate) : null,
        hourlyRate: hourlyRate ? parseFloat(hourlyRate) : null,
        salary: salary ? parseFloat(salary) : null,
        payType: payType || null,
        addressLine1: addressLine1 || null,
        addressLine2: addressLine2 || null,
        city: city || null,
        state: state || null,
        postalCode: postalCode || null,
        emergencyContactName: emergencyContactName || null,
        emergencyContactPhone: emergencyContactPhone || null,
      },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            rateLimit: true,
            lastUsedAt: true,
            expiresAt: true,
            isActive: true,
          },
        },
      },
    });

    res.status(201).json({
      data: {
        ...employee,
        apiKey: apiKey, // Only returned on creation
      },
      message: 'Employee created successfully. Save the API key securely - it will not be shown again.',
    });
}));

/**
 * PUT /api/employees/:id
 * Update an employee (admin only, or employee updating their own profile)
 */
employeesRouter.put('/:id', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  const isAdmin = req.user?.role === 'admin';
  const userId = req.user?.id;
  
  routeLogger.debug(`Updating employee: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid employee ID format');
  }

  // Non-admins can only update their own profile (limited fields)
  if (!isAdmin && id !== userId) {
    throw new ForbiddenError('You can only update your own profile');
  }

    const {
      name,
      phone,
      role,
      employeeId,
      hireDate,
      terminationDate,
      hourlyRate,
      salary,
      payType,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      emergencyContactName,
      emergencyContactPhone,
      isActive,
    } = (req as any).body;

  // Check if employee exists
  const existing = await prisma.user.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError('Employee', id);
  }

  // Only admins can change role and isActive
  const updateData: any = {};
  if (name) updateData.name = sanitizeString(name, 255);
  if (phone !== undefined) {
    if (phone && !validatePhone(phone)) {
      throw new ValidationError('Invalid phone format');
    }
    updateData.phone = phone ? sanitizeString(phone, 50) : null;
  }
  if (addressLine1 !== undefined) updateData.addressLine1 = addressLine1 ? sanitizeString(addressLine1, 255) : null;
  if (addressLine2 !== undefined) updateData.addressLine2 = addressLine2 ? sanitizeString(addressLine2, 255) : null;
  if (city !== undefined) updateData.city = city ? sanitizeString(city, 100) : null;
  if (state !== undefined) updateData.state = state ? sanitizeString(state, 2).toUpperCase() : null;
  if (postalCode !== undefined) updateData.postalCode = postalCode ? sanitizeString(postalCode, 10) : null;
  if (emergencyContactName !== undefined) updateData.emergencyContactName = emergencyContactName ? sanitizeString(emergencyContactName, 255) : null;
  if (emergencyContactPhone !== undefined) {
    if (emergencyContactPhone && !validatePhone(emergencyContactPhone)) {
      throw new ValidationError('Invalid emergency contact phone format');
    }
    updateData.emergencyContactPhone = emergencyContactPhone ? sanitizeString(emergencyContactPhone, 50) : null;
  }

  if (isAdmin) {
    if (role && ['admin', 'staff'].includes(role)) updateData.role = role;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (employeeId !== undefined) updateData.employeeId = employeeId ? sanitizeString(employeeId, 50) : null;
    if (hireDate !== undefined) updateData.hireDate = hireDate ? new Date(hireDate) : null;
    if (terminationDate !== undefined) updateData.terminationDate = terminationDate ? new Date(terminationDate) : null;
    if (hourlyRate !== undefined) updateData.hourlyRate = hourlyRate ? parseFloat(hourlyRate.toString()) : null;
    if (salary !== undefined) updateData.salary = salary ? parseFloat(salary.toString()) : null;
    if (payType !== undefined) updateData.payType = payType ? sanitizeString(payType, 50) : null;
  }

  const employee = await prisma.user.update({
    where: { id },
    data: updateData,
    include: {
      apiKey: {
        select: {
          id: true,
          name: true,
          lastUsedAt: true,
          isActive: true,
        },
      },
      licenses: {
        where: { isActive: true },
      },
    },
  });

  routeLogger.info(`Updated employee: ${id}`);
  res.json({ data: employee });
}));

/**
 * DELETE /api/employees/:id
 * Deactivate an employee (admin only)
 */
employeesRouter.delete('/:id', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as any).params;
  
  routeLogger.debug(`Deactivating employee: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid employee ID format');
  }

  // Don't allow deleting yourself
  if (id === req.user?.id) {
    throw new ValidationError('You cannot deactivate your own account');
  }

  // Check if employee exists
  const existing = await prisma.user.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError('Employee', id);
  }

  // Soft delete by setting isActive to false
  const employee = await prisma.user.update({
    where: { id },
    data: {
      isActive: false,
      terminationDate: new Date(),
    },
  });

  routeLogger.info(`Deactivated employee: ${id}`);
  res.json({
    data: employee,
    message: 'Employee deactivated successfully',
  });
}));

// ============================================
// Employee Licenses
// ============================================

/**
 * GET /api/employees/:id/licenses
 * Get all licenses for an employee
 */
employeesRouter.get('/:id/licenses', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const isAdmin = req.user?.role === 'admin';
    const userId = req.user?.id;

    if (!isAdmin && id !== userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You can only view your own licenses',
        },
      });
    }

    const licenses = await prisma.employeeLicense.findMany({
      where: { userId: id },
      orderBy: { expirationDate: 'asc' },
    });

    res.json({ data: licenses });
  } catch (error: any) {
    console.error('Error fetching licenses:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch licenses',
      },
    });
  }
});

/**
 * POST /api/employees/:id/licenses
 * Add a license to an employee (admin only)
 */
employeesRouter.post('/:id/licenses', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const {
      licenseType,
      licenseNumber,
      issuingState,
      issueDate,
      expirationDate,
      documentUrl,
      notes,
    } = (req as any).body;

    if (!licenseType || !licenseNumber || !expirationDate) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'licenseType, licenseNumber, and expirationDate are required',
        },
      });
    }

    const license = await prisma.employeeLicense.create({
      data: {
        userId: id,
        licenseType,
        licenseNumber,
        issuingState: issuingState || null,
        issueDate: issueDate ? new Date(issueDate) : null,
        expirationDate: new Date(expirationDate),
        documentUrl: documentUrl || null,
        notes: notes || null,
        isActive: true,
      },
    });

    res.status(201).json({ data: license });
  } catch (error: any) {
    console.error('Error creating license:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to create license',
      },
    });
  }
});

/**
 * PUT /api/employees/:id/licenses/:licenseId
 * Update a license (admin only)
 */
employeesRouter.put('/:id/licenses/:licenseId', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { licenseId } = (req as any).params;
    const {
      licenseType,
      licenseNumber,
      issuingState,
      issueDate,
      expirationDate,
      documentUrl,
      notes,
      isActive,
    } = (req as any).body;

    const updateData: any = {};
    if (licenseType) updateData.licenseType = licenseType;
    if (licenseNumber) updateData.licenseNumber = licenseNumber;
    if (issuingState !== undefined) updateData.issuingState = issuingState;
    if (issueDate !== undefined) updateData.issueDate = issueDate ? new Date(issueDate) : null;
    if (expirationDate) updateData.expirationDate = new Date(expirationDate);
    if (documentUrl !== undefined) updateData.documentUrl = documentUrl;
    if (notes !== undefined) updateData.notes = notes;
    if (isActive !== undefined) updateData.isActive = isActive;

    const license = await prisma.employeeLicense.update({
      where: { id: licenseId },
      data: updateData,
    });

    res.json({ data: license });
  } catch (error: any) {
    console.error('Error updating license:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to update license',
      },
    });
  }
});

/**
 * DELETE /api/employees/:id/licenses/:licenseId
 * Delete a license (admin only)
 */
employeesRouter.delete('/:id/licenses/:licenseId', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { licenseId } = (req as any).params;

    await prisma.employeeLicense.delete({
      where: { id: licenseId },
    });

    res.json({ message: 'License deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting license:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to delete license',
      },
    });
  }
});

// ============================================
// Time Cards
// ============================================

/**
 * GET /api/employees/:id/time-cards
 * Get time cards for an employee
 */
employeesRouter.get('/:id/time-cards', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const { startDate, endDate, jobId } = (req as any).query;
    const isAdmin = req.user?.role === 'admin';
    const userId = req.user?.id;

    if (!isAdmin && id !== userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You can only view your own time cards',
        },
      });
    }

    const where: any = { userId: id };
    if (jobId) where.jobId = jobId as string;
    if (startDate || endDate) {
      where.clockInAt = {};
      if (startDate) where.clockInAt.gte = new Date(startDate as string);
      if (endDate) where.clockInAt.lte = new Date(endDate as string);
    }

    const timeCards = await prisma.timeCard.findMany({
      where,
      include: {
        job: {
          select: {
            id: true,
            jobNumber: true,
            customer: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      orderBy: { clockInAt: 'desc' },
    });

    res.json({ data: timeCards });
  } catch (error: any) {
    console.error('Error fetching time cards:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch time cards',
      },
    });
  }
});

/**
 * POST /api/employees/:id/time-cards/clock-in
 * Clock in (employee or admin)
 */
employeesRouter.post('/:id/time-cards/clock-in', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const { jobId, notes } = (req as any).body;
    const isAdmin = req.user?.role === 'admin';
    const userId = req.user?.id;

    if (!isAdmin && id !== userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You can only clock in for yourself',
        },
      });
    }

    // Check if employee is already clocked in
    const activeTimeCard = await prisma.timeCard.findFirst({
      where: {
        userId: id,
        clockOutAt: null,
      },
    });

    if (activeTimeCard) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Employee is already clocked in',
        },
      });
    }

    // Get employee's current hourly rate
    const employee = await prisma.user.findUnique({
      where: { id },
      select: { hourlyRate: true },
    });

    const timeCard = await prisma.timeCard.create({
      data: {
        userId: id,
        jobId: jobId || null,
        clockInAt: new Date(),
        hourlyRate: employee?.hourlyRate || null,
        notes: notes || null,
      },
      include: {
        job: {
          select: {
            id: true,
            jobNumber: true,
            customer: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    res.status(201).json({ data: timeCard });
  } catch (error: any) {
    console.error('Error clocking in:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to clock in',
      },
    });
  }
});

/**
 * POST /api/employees/:id/time-cards/:timeCardId/clock-out
 * Clock out (employee or admin)
 */
employeesRouter.post('/:id/time-cards/:timeCardId/clock-out', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id, timeCardId } = (req as any).params;
    const { breakMinutes, notes } = (req as any).body;
    const isAdmin = req.user?.role === 'admin';
    const userId = req.user?.id;

    if (!isAdmin && id !== userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You can only clock out for yourself',
        },
      });
    }

    const timeCard = await prisma.timeCard.findUnique({
      where: { id: timeCardId },
    });

    if (!timeCard || timeCard.userId !== id) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Time card not found',
        },
      });
    }

    if (timeCard.clockOutAt) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Employee is already clocked out',
        },
      });
    }

    const clockOutAt = new Date();
    const totalMinutes = Math.floor(
      (clockOutAt.getTime() - timeCard.clockInAt.getTime()) / (1000 * 60)
    ) - (breakMinutes || 0);

    const updated = await prisma.timeCard.update({
      where: { id: timeCardId },
      data: {
        clockOutAt,
        breakMinutes: breakMinutes || 0,
        totalMinutes,
        notes: notes ? `${timeCard.notes || ''}\n${notes}`.trim() : timeCard.notes,
      },
      include: {
        job: {
          select: {
            id: true,
            jobNumber: true,
            customer: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    res.json({ data: updated });
  } catch (error: any) {
    console.error('Error clocking out:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to clock out',
      },
    });
  }
});

/**
 * PUT /api/employees/:id/time-cards/:timeCardId/approve
 * Approve a time card (admin only)
 */
employeesRouter.put('/:id/time-cards/:timeCardId/approve', authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { timeCardId } = (req as any).params;

    const timeCard = await prisma.timeCard.update({
      where: { id: timeCardId },
      data: {
        isApproved: true,
        approvedBy: req.user?.id,
        approvedAt: new Date(),
      },
      include: {
        job: {
          select: {
            id: true,
            jobNumber: true,
          },
        },
      },
    });

    res.json({ data: timeCard });
  } catch (error: any) {
    console.error('Error approving time card:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to approve time card',
      },
    });
  }
});

// ============================================
// Job Assignments
// ============================================

/**
 * GET /api/employees/:id/job-assignments
 * Get job assignments for an employee
 */
employeesRouter.get('/:id/job-assignments', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const { status } = (req as any).query;

    const where: any = { userId: id };
    if (status) {
      where.job = { status: status as string };
    }

    const assignments = await prisma.jobAssignment.findMany({
      where,
      include: {
        job: {
          include: {
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: { assignedAt: 'desc' },
    });

    res.json({ data: assignments });
  } catch (error: any) {
    console.error('Error fetching job assignments:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch job assignments',
      },
    });
  }
});

/**
 * POST /api/employees/:id/job-assignments
 * Assign an employee to a job (admin only)
 */
employeesRouter.post('/:id/job-assignments', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const { jobId, role, notes } = (req as any).body;

    if (!jobId) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'jobId is required',
        },
      });
    }

    const assignment = await prisma.jobAssignment.create({
      data: {
        jobId,
        userId: id,
        role: role || null,
        notes: notes || null,
        assignedBy: req.user?.id,
      },
      include: {
        job: {
          include: {
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    res.status(201).json({ data: assignment });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: {
          code: 'DUPLICATE_ENTRY',
          message: 'Employee is already assigned to this job',
        },
      });
    }
    console.error('Error creating job assignment:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to assign employee to job',
      },
    });
  }
});

/**
 * DELETE /api/employees/:id/job-assignments/:assignmentId
 * Remove an employee from a job (admin only)
 */
employeesRouter.delete('/:id/job-assignments/:assignmentId', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { assignmentId } = (req as any).params;

    await prisma.jobAssignment.delete({
      where: { id: assignmentId },
    });

    res.json({ message: 'Job assignment removed successfully' });
  } catch (error: any) {
    console.error('Error removing job assignment:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to remove job assignment',
      },
    });
  }
});




