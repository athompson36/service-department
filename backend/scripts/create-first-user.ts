/**
 * Script to create the first admin user
 * Run this directly to bootstrap the system
 * 
 * Usage: 
 *   - On server: npx ts-node scripts/create-first-user.ts
 *   - Or via Docker: docker exec -it service-department-backend-1 npx ts-node scripts/create-first-user.ts
 * 
 * Note: This requires DATABASE_URL to be set and database to be accessible
 */

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { generateApiKey, hashApiKey } from '../src/middleware/auth';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Prisma with adapter (same as in lib/prisma.ts)
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function createFirstUser() {
  try {
    console.log('🔧 Creating first admin user...');

    // Check if any users exist
    const existingUsers = await prisma.user.findMany();
    if (existingUsers.length > 0) {
      console.log('⚠️  Users already exist. Use the API to create more users.');
      console.log('   Existing users:', existingUsers.map(u => `${u.name} (${u.email})`).join(', '));
      return;
    }

    // Generate API key
    const apiKey = await generateApiKey();
    const hashedKey = await hashApiKey(apiKey);

    // Create API key record
    const keyRecord = await prisma.apiKey.create({
      data: {
        key: hashedKey,
        name: "Rod's API Key",
        rateLimit: 1000,
        isActive: true,
      },
    });

    // Create admin user
    const user = await prisma.user.create({
      data: {
        email: 'rod@servicedepartment.com',
        name: 'Rod',
        phone: null,
        role: 'admin',
        apiKeyId: keyRecord.id,
        isActive: true,
      },
    });

    console.log('');
    console.log('✅ First admin user created successfully!');
    console.log('');
    console.log('📝 User Details:');
    console.log(`   Name: ${user.name}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Role: ${user.role}`);
    console.log('');
    console.log('🔑 API KEY (SAVE THIS - IT WON\'T BE SHOWN AGAIN):');
    console.log(`   ${apiKey}`);
    console.log('');
    console.log('💡 Use this API key to login to the mobile app!');
    console.log('');

  } catch (error: any) {
    console.error('❌ Error creating user:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

createFirstUser();

