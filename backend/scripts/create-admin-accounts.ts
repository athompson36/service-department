/**
 * Create Admin Accounts for Andrew and Rod
 * 
 * This script creates admin user accounts with username/password authentication
 * and automatically generates API keys for them.
 */

import prisma from '../src/lib/prisma';
import bcrypt from 'bcrypt';
import { generateApiKey, hashApiKey } from '../src/middleware/auth';
import { logger } from '../src/utils/logger';

const log = logger.withContext('CreateAdminAccounts');

const API_KEY_ROTATION_DAYS = 90;

interface AdminAccount {
  email: string;
  name: string;
  password: string;
  role: 'admin';
}

const adminAccounts: AdminAccount[] = [
  {
    email: 'andrew@servicedepartment.com',
    name: 'Andrew',
    password: 'ChangeMe123!', // Should be changed on first login
    role: 'admin',
  },
  {
    email: 'rod@servicedepartment.com',
    name: 'Rod',
    password: 'ChangeMe123!', // Should be changed on first login
    role: 'admin',
  },
];

async function createAdminAccount(account: AdminAccount) {
  try {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: account.email },
    });

    if (existingUser) {
      log.info(`User ${account.email} already exists, updating...`);
      
      // Update password if user exists but doesn't have one
      if (!existingUser.passwordHash) {
        const passwordHash = await bcrypt.hash(account.password, 12);
        await prisma.user.update({
          where: { id: existingUser.id },
          data: { passwordHash },
        });
        log.info(`Password set for existing user ${account.email}`);
      }

      // Ensure user has an API key
      if (!existingUser.apiKeyId) {
        const apiKey = await generateApiKey();
        const hashedKey = await hashApiKey(apiKey);
        
        const keyRecord = await prisma.apiKey.create({
          data: {
            key: hashedKey,
            name: `${account.name}'s API Key`,
            userId: existingUser.id,
            rateLimit: 1000,
            isActive: true,
            expiresAt: new Date(Date.now() + API_KEY_ROTATION_DAYS * 24 * 60 * 60 * 1000),
          },
        });

        await prisma.user.update({
          where: { id: existingUser.id },
          data: { apiKeyId: keyRecord.id },
        });

        log.info(`API key created for existing user ${account.email}`);
        log.info(`API Key: ${apiKey}`);
      }

      // Ensure user is admin
      if (existingUser.role !== 'admin') {
        await prisma.user.update({
          where: { id: existingUser.id },
          data: { role: 'admin' },
        });
        log.info(`Role updated to admin for ${account.email}`);
      }

      return;
    }

    // Create new user
    log.info(`Creating admin account for ${account.email}...`);

    // Hash password
    const passwordHash = await bcrypt.hash(account.password, 12);

    // Generate API key
    const apiKey = await generateApiKey();
    const hashedKey = await hashApiKey(apiKey);

    // Create API key record
    const keyRecord = await prisma.apiKey.create({
      data: {
        key: hashedKey,
        name: `${account.name}'s API Key`,
        rateLimit: 1000,
        isActive: true,
        expiresAt: new Date(Date.now() + API_KEY_ROTATION_DAYS * 24 * 60 * 60 * 1000),
      },
    });

    // Create user
    const user = await prisma.user.create({
      data: {
        email: account.email,
        name: account.name,
        role: account.role,
        passwordHash,
        apiKeyId: keyRecord.id,
        isActive: true,
      },
    });

    // Link API key to user
    await prisma.apiKey.update({
      where: { id: keyRecord.id },
      data: { userId: user.id },
    });

    log.info(`✅ Admin account created for ${account.email}`);
    log.info(`   Name: ${account.name}`);
    log.info(`   Email: ${account.email}`);
    log.info(`   Password: ${account.password} (CHANGE THIS ON FIRST LOGIN!)`);
    log.info(`   API Key: ${apiKey}`);
    log.info(`   API Key ID: ${keyRecord.id}`);
  } catch (error: any) {
    log.error(`Failed to create admin account for ${account.email}:`, error.message);
    throw error;
  }
}

async function main() {
  log.info('Starting admin account creation...');

  try {
    for (const account of adminAccounts) {
      await createAdminAccount(account);
    }

    log.info('✅ All admin accounts created successfully!');
    log.warn('⚠️  IMPORTANT: Change default passwords on first login!');
  } catch (error: any) {
    log.error('Failed to create admin accounts:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();


