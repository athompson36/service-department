/**
 * Authentication Routes
 * 
 * Handles username/password login and JWT token management
 */

import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { generateApiKey, hashApiKey } from '../middleware/auth';
import { asyncHandler, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

export const authRouter = Router();
const routeLogger = logger.withContext('AuthRoute');

// JWT configuration
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === 'test') {
    return secret || 'test-jwt-secret-must-be-at-least-32-chars-long';
  }
  throw new Error('JWT_SECRET environment variable (min 32 chars) must be configured');
}
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const API_KEY_ROTATION_DAYS = 90; // Rotate API keys every 90 days

interface LoginRequest {
  email: string;
  password: string;
}

interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  phone?: string;
  role?: 'admin' | 'staff';
}

/**
 * POST /api/auth/login
 * Login with username (email) and password
 * Returns JWT token and user info
 */
authRouter.post('/login', asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as LoginRequest;

  if (!email || !password) {
    throw new ValidationError('Email and password are required');
  }

  // Find user by email
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: {
      apiKey: {
        select: {
          id: true,
          name: true,
          isActive: true,
          expiresAt: true,
        },
      },
    },
  });

  if (!user || !user.isActive) {
    routeLogger.warn('Login attempt with invalid email', { email });
    throw new ValidationError('Invalid email or password');
  }

  // Check if user has a password set
  if (!user.passwordHash) {
    routeLogger.warn('Login attempt for user without password', { userId: user.id });
    throw new ValidationError('Account not set up. Please contact an administrator.');
  }

  // Verify password
  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    routeLogger.warn('Login attempt with invalid password', { userId: user.id });
    throw new ValidationError('Invalid email or password');
  }

  // Ensure user has an API key (create if missing)
  let apiKeyRecord = user.apiKey;
  if (!apiKeyRecord || !apiKeyRecord.isActive) {
    routeLogger.info('Creating API key for user', { userId: user.id });
    const apiKey = await generateApiKey();
    const hashedKey = await hashApiKey(apiKey);
    
    // If existing key exists but is inactive, update it; otherwise create new
    if (apiKeyRecord) {
      apiKeyRecord = await prisma.apiKey.update({
        where: { id: apiKeyRecord.id },
        data: {
          key: hashedKey,
          isActive: true,
          expiresAt: new Date(Date.now() + API_KEY_ROTATION_DAYS * 24 * 60 * 60 * 1000),
        },
      });
    } else {
      apiKeyRecord = await prisma.apiKey.create({
        data: {
          key: hashedKey,
          name: `${user.name}'s API Key`,
          userId: user.id,
          rateLimit: 1000,
          isActive: true,
          expiresAt: new Date(Date.now() + API_KEY_ROTATION_DAYS * 24 * 60 * 60 * 1000),
        },
      });
      
      // Link API key to user
      await prisma.user.update({
        where: { id: user.id },
        data: { apiKeyId: apiKeyRecord.id },
      });
    }
  }

  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  // Generate JWT token
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      apiKeyId: apiKeyRecord.id,
    },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  routeLogger.info('User logged in successfully', { userId: user.id, email: user.email });

  res.json({
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      apiKeyId: apiKeyRecord.id,
    },
  });
}));

/**
 * POST /api/auth/register
 * Register a new user account (public endpoint, but may require admin approval)
 * Auto-generates API key
 */
authRouter.post('/register', asyncHandler(async (req: Request, res: Response) => {
  const { email, password, name, phone, role } = req.body as RegisterRequest;

  if (!email || !password || !name) {
    throw new ValidationError('Email, password, and name are required');
  }

  // Validate password strength
  if (password.length < 8) {
    throw new ValidationError('Password must be at least 8 characters long');
  }

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (existingUser) {
    throw new ValidationError('A user with this email already exists');
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // Generate API key
  const apiKey = await generateApiKey();
  const hashedKey = await hashApiKey(apiKey);

  // Create API key record
  const keyRecord = await prisma.apiKey.create({
    data: {
      key: hashedKey,
      name: `${name}'s API Key`,
      rateLimit: 1000,
      isActive: true,
      expiresAt: new Date(Date.now() + API_KEY_ROTATION_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  // Public self-registration ALWAYS assigns the lowest-privilege 'staff' role
  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase().trim(),
      name,
      phone: phone || null,
      role: 'staff',
      passwordHash,
      apiKeyId: keyRecord.id,
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
    },
  });

  // Link API key to user
  await prisma.apiKey.update({
    where: { id: keyRecord.id },
    data: { userId: user.id },
  });

  routeLogger.info('New user registered', { userId: user.id, email: user.email });

  // Generate JWT token
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      apiKeyId: keyRecord.id,
    },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  res.status(201).json({
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      apiKeyId: keyRecord.id,
      // API key is only returned on registration - user should save it
      apiKey,
      message: 'Account created successfully. Save your API key securely - it will not be shown again.',
    },
  });
}));

/**
 * POST /api/auth/refresh
 * Refresh JWT token (requires valid token)
 */
authRouter.post('/refresh', asyncHandler(async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ValidationError('Authorization token required');
  }

  const token = authHeader.substring(7);
  
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as any;
    
    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        apiKey: {
          select: {
            id: true,
            isActive: true,
          },
        },
      },
    });

    if (!user || !user.isActive || !user.apiKey || !user.apiKey.isActive) {
      throw new ValidationError('Invalid token');
    }

    // Generate new token
    const newToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
        apiKeyId: user.apiKey.id,
      },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
    );

    res.json({
      data: {
        token: newToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
    });
  } catch (error: any) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      throw new ValidationError('Invalid or expired token');
    }
    throw error;
  }
}));

/**
 * POST /api/auth/logout
 * Logout (client-side token removal, but can track here if needed)
 */
authRouter.post('/logout', asyncHandler(async (req: Request, res: Response) => {
  // For JWT tokens, logout is handled client-side by removing the token
  // We could implement token blacklisting here if needed
  res.json({
    data: {
      message: 'Logged out successfully',
    },
  });
}));


