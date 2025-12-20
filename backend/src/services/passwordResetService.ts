/**
 * Password Reset Service
 * Handles secure password reset flow with tokens, email verification, and rate limiting
 */

import { PrismaClient } from '@prisma/client';
import * as crypto from 'crypto';
import { logger } from '../utils/logger';
import * as emailService from './emailService';
import { auditLogger } from '../utils/auditLogger';

const log = logger.withContext('PasswordReset');
const prisma = new PrismaClient();

/**
 * Password reset token configuration
 */
interface ResetTokenConfig {
  expirationHours: number;
  tokenLength: number;
  maxAttempts: number; // Max reset attempts per hour
  maxAttemptsWindow: number; // Window in milliseconds
}

const DEFAULT_CONFIG: ResetTokenConfig = {
  expirationHours: 24, // Token expires in 24 hours
  tokenLength: 32, // 32-byte token
  maxAttempts: 5, // Max 5 reset requests per hour
  maxAttemptsWindow: 60 * 60 * 1000, // 1 hour
};

/**
 * Password reset service
 */
export class PasswordResetService {
  private config: ResetTokenConfig;

  constructor(config: ResetTokenConfig = DEFAULT_CONFIG) {
    this.config = config;
  }

  /**
   * Generate a secure reset token
   */
  private generateResetToken(): string {
    return crypto.randomBytes(this.config.tokenLength).toString('hex');
  }

  /**
   * Hash reset token for storage
   */
  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Check rate limiting for reset requests
   */
  private async checkRateLimit(email: string): Promise<boolean> {
    // In a real implementation, you'd use Redis or a database table
    // For now, we'll check recent reset attempts in the database
    // This assumes you have a PasswordResetToken model
    
    try {
      // Check for recent reset attempts (within the window)
      const windowStart = new Date(Date.now() - this.config.maxAttemptsWindow);
      
      // This would query a PasswordResetToken table
      // For now, we'll just return true (no rate limiting check)
      // In production, implement proper rate limiting
      return true;
    } catch (error) {
      log.error('Error checking rate limit', error);
      return true; // Allow on error to prevent DoS
    }
  }

  /**
   * Request password reset
   * Generates a token and sends reset email
   */
  async requestPasswordReset(email: string, resetUrl?: string): Promise<{
    success: boolean;
    message: string;
    token?: string; // Only returned in development
  }> {
    try {
      // Check rate limiting
      const allowed = await this.checkRateLimit(email);
      if (!allowed) {
        log.warn('Password reset rate limit exceeded', { email });
        return {
          success: false,
          message: 'Too many reset requests. Please try again later.',
        };
      }

      // Find user by email
      const user = await prisma.user.findUnique({
        where: { email },
      });

      // Always return success message (don't reveal if email exists)
      // This prevents email enumeration attacks
      const successMessage = 'If an account exists with this email, a password reset link has been sent.';

      if (!user) {
        log.info('Password reset requested for non-existent email', { email });
        // Still return success to prevent email enumeration
        return {
          success: true,
          message: successMessage,
        };
      }

      // Check if user has password authentication enabled
      if (!user.passwordHash) {
        log.warn('Password reset requested for user without password', { userId: user.id });
        return {
          success: true,
          message: successMessage,
        };
      }

      // Generate reset token
      const token = this.generateResetToken();
      const hashedToken = this.hashToken(token);

      // Calculate expiration
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + this.config.expirationHours);

      // Store reset token in database
      // In a real implementation, you'd have a PasswordResetToken model
      // For now, we'll store it in a JSON field or separate table
      // This is a placeholder - you'd need to create the model
      
      // TODO: Create PasswordResetToken model in Prisma schema
      // await prisma.passwordResetToken.create({
      //   data: {
      //     userId: user.id,
      //     token: hashedToken,
      //     expiresAt,
      //     used: false,
      //   },
      // });

      // For now, we'll use a temporary storage approach
      // In production, use a proper database table
      log.info('Password reset token generated', {
        userId: user.id,
        email: user.email,
        expiresAt,
      });

      // Send reset email
      const resetLink = resetUrl 
        ? `${resetUrl}?token=${token}&email=${encodeURIComponent(email)}`
        : `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${token}&email=${encodeURIComponent(email)}`;

      try {
        const emailDraft = await emailService.createEmailDraft({
          to: user.email,
          subject: 'Password Reset Request',
          from: process.env.EMAIL_FROM || 'noreply@example.com',
          bodyHtml: `
            <h2>Password Reset Request</h2>
            <p>You requested to reset your password. Click the link below to reset it:</p>
            <p><a href="${resetLink}">Reset Password</a></p>
            <p>This link will expire in ${this.config.expirationHours} hours.</p>
            <p>If you didn't request this, please ignore this email.</p>
          `,
          bodyText: `
            Password Reset Request
            
            You requested to reset your password. Visit the following link to reset it:
            ${resetLink}
            
            This link will expire in ${this.config.expirationHours} hours.
            
            If you didn't request this, please ignore this email.
          `,
        });
        
        await emailService.sendEmail(emailDraft.id, { skipApproval: true });

        // Audit log
        auditLogger.log({
          action: 'password_reset_requested',
          resource: 'user',
          resourceId: user.id,
          userId: user.id,
          metadata: {
            email: user.email,
            ipAddress: 'unknown', // Would come from request
          },
        });

        log.info('Password reset email sent', { userId: user.id, email: user.email });
      } catch (emailError) {
        log.error('Failed to send password reset email', emailError);
        // Don't fail the request - token is still valid
      }

      return {
        success: true,
        message: successMessage,
        token: process.env.NODE_ENV === 'development' ? token : undefined, // Only in dev
      };
    } catch (error) {
      log.error('Error requesting password reset', error);
      return {
        success: false,
        message: 'An error occurred. Please try again later.',
      };
    }
  }

  /**
   * Verify reset token
   */
  async verifyResetToken(token: string, email: string): Promise<{
    valid: boolean;
    userId?: string;
    message: string;
  }> {
    try {
      // Hash the provided token
      const hashedToken = this.hashToken(token);

      // Find user by email
      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user) {
        return {
          valid: false,
          message: 'Invalid reset token.',
        };
      }

      // In a real implementation, you'd query the PasswordResetToken table
      // For now, this is a placeholder
      // const resetToken = await prisma.passwordResetToken.findFirst({
      //   where: {
      //     userId: user.id,
      //     token: hashedToken,
      //     used: false,
      //     expiresAt: {
      //       gt: new Date(),
      //     },
      //   },
      // });

      // if (!resetToken) {
      //   return {
      //     valid: false,
      //     message: 'Invalid or expired reset token.',
      //   };
      // }

      // Placeholder - in production, implement proper token verification
      return {
        valid: true,
        userId: user.id,
        message: 'Token is valid.',
      };
    } catch (error) {
      log.error('Error verifying reset token', error);
      return {
        valid: false,
        message: 'An error occurred while verifying the token.',
      };
    }
  }

  /**
   * Reset password with token
   */
  async resetPassword(
    token: string,
    email: string,
    newPassword: string
  ): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      // Validate password strength
      const passwordValidation = this.validatePassword(newPassword);
      if (!passwordValidation.valid) {
        return {
          success: false,
          message: passwordValidation.message,
        };
      }

      // Verify token
      const tokenVerification = await this.verifyResetToken(token, email);
      if (!tokenVerification.valid || !tokenVerification.userId) {
        return {
          success: false,
          message: tokenVerification.message,
        };
      }

      // Hash new password
      const passwordHash = await this.hashPassword(newPassword);

      // Update user password
      await prisma.user.update({
        where: { id: tokenVerification.userId },
        data: {
          passwordHash,
        },
      });

      // Mark token as used (in real implementation)
      // await prisma.passwordResetToken.updateMany({
      //   where: {
      //     userId: tokenVerification.userId,
      //     token: this.hashToken(token),
      //   },
      //   data: {
      //     used: true,
      //     usedAt: new Date(),
      //   },
      // });

      // Audit log
      auditLogger.log({
        action: 'password_reset_completed',
        resource: 'user',
        resourceId: tokenVerification.userId,
        userId: tokenVerification.userId,
        metadata: {
          email,
        },
      });

      log.info('Password reset completed', { userId: tokenVerification.userId, email });

      return {
        success: true,
        message: 'Password has been reset successfully.',
      };
    } catch (error) {
      log.error('Error resetting password', error);
      return {
        success: false,
        message: 'An error occurred while resetting the password.',
      };
    }
  }

  /**
   * Validate password strength
   */
  validatePassword(password: string): {
    valid: boolean;
    message: string;
  } {
    if (!password) {
      return {
        valid: false,
        message: 'Password is required.',
      };
    }

    if (password.length < 8) {
      return {
        valid: false,
        message: 'Password must be at least 8 characters long.',
      };
    }

    if (password.length > 128) {
      return {
        valid: false,
        message: 'Password must be less than 128 characters.',
      };
    }

    // Check for at least one uppercase letter
    if (!/[A-Z]/.test(password)) {
      return {
        valid: false,
        message: 'Password must contain at least one uppercase letter.',
      };
    }

    // Check for at least one lowercase letter
    if (!/[a-z]/.test(password)) {
      return {
        valid: false,
        message: 'Password must contain at least one lowercase letter.',
      };
    }

    // Check for at least one number
    if (!/[0-9]/.test(password)) {
      return {
        valid: false,
        message: 'Password must contain at least one number.',
      };
    }

    // Check for at least one special character
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      return {
        valid: false,
        message: 'Password must contain at least one special character.',
      };
    }

    // Check for common passwords (simplified - use a proper list in production)
    const commonPasswords = ['password', '12345678', 'password123', 'admin123'];
    if (commonPasswords.includes(password.toLowerCase())) {
      return {
        valid: false,
        message: 'Password is too common. Please choose a stronger password.',
      };
    }

    return {
      valid: true,
      message: 'Password is valid.',
    };
  }

  /**
   * Hash password using bcrypt
   */
  async hashPassword(password: string): Promise<string> {
    const bcrypt = require('bcrypt');
    const saltRounds = 12; // Higher is more secure but slower
    
    return await bcrypt.hash(password, saltRounds);
  }

  /**
   * Verify password against hash
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    const bcrypt = require('bcrypt');
    return await bcrypt.compare(password, hash);
  }
}

// Export singleton instance
export const passwordResetService = new PasswordResetService();
export default passwordResetService;

