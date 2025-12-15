/**
 * Setup Rod's API Key
 * Creates or verifies the API key for Rod's admin account
 */

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashApiKey, verifyApiKey } from '../src/middleware/auth';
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

const ROD_API_KEY = 'tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349';
const ROD_EMAIL = 'rod@servicedepartment.com';
const ROD_NAME = 'Rod';

async function setupRodApiKey() {
  try {
    console.log('🔧 Setting up Rod\'s API key...\n');

    // Step 1: Check if user exists
    let user = await prisma.user.findUnique({
      where: { email: ROD_EMAIL },
      include: { apiKey: true },
    });

    if (user && user.apiKey) {
      // User exists with API key - verify it matches
      console.log('✅ User found:', user.name);
      console.log('   Email:', user.email);
      console.log('   Role:', user.role);
      console.log('   API Key ID:', user.apiKey.id);
      
      // Verify the API key matches
      const isValid = await verifyApiKey(ROD_API_KEY, user.apiKey.key);
      if (isValid) {
        console.log('\n✅ API key is valid and matches!');
        console.log('   You can use this key to login.');
        return;
      } else {
        console.log('\n⚠️  Existing API key does not match.');
        console.log('   Creating new API key...');
        
        // Create new API key
        const hashedKey = await hashApiKey(ROD_API_KEY);
        const newKeyRecord = await prisma.apiKey.create({
          data: {
            key: hashedKey,
            name: `${ROD_NAME}'s API Key`,
            userId: user.id,
            rateLimit: 1000,
            isActive: true,
          },
        });

        // Update user to use new key
        await prisma.user.update({
          where: { id: user.id },
          data: { apiKeyId: newKeyRecord.id },
        });

        // Deactivate old key
        await prisma.apiKey.update({
          where: { id: user.apiKey.id },
          data: { isActive: false },
        });

        console.log('✅ New API key created and linked to user!');
        return;
      }
    }

    // Step 2: Check if API key exists but isn't linked to a user
    const allKeys = await prisma.apiKey.findMany({
      where: { isActive: true },
    });

    let matchingKey = null;
    for (const keyRecord of allKeys) {
      const isValid = await verifyApiKey(ROD_API_KEY, keyRecord.key);
      if (isValid) {
        matchingKey = keyRecord;
        break;
      }
    }

    if (matchingKey) {
      console.log('✅ Found existing API key in database');
      
      if (user) {
        // User exists but key isn't linked
        console.log('   Linking API key to existing user...');
        user = await prisma.user.update({
          where: { id: user.id },
          data: { apiKeyId: matchingKey.id },
          include: { apiKey: true },
        });
        console.log('✅ API key linked to user!');
      } else {
        // Create user and link to existing key
        console.log('   Creating user and linking to API key...');
        user = await prisma.user.create({
          data: {
            email: ROD_EMAIL,
            name: ROD_NAME,
            role: 'admin',
            apiKeyId: matchingKey.id,
            isActive: true,
          },
          include: { apiKey: true },
        });
        console.log('✅ User created and linked to API key!');
      }
      return;
    }

    // Step 3: Create everything from scratch
    console.log('   Creating new API key and user...');
    
    const hashedKey = await hashApiKey(ROD_API_KEY);
    const keyRecord = await prisma.apiKey.create({
      data: {
        key: hashedKey,
        name: `${ROD_NAME}'s API Key`,
        rateLimit: 1000,
        isActive: true,
      },
    });

    if (user) {
      // User exists but no key - link them
      user = await prisma.user.update({
        where: { id: user.id },
        data: { apiKeyId: keyRecord.id },
        include: { apiKey: true },
      });
      console.log('✅ API key created and linked to existing user!');
    } else {
      // Create new user
      user = await prisma.user.create({
        data: {
          email: ROD_EMAIL,
          name: ROD_NAME,
          role: 'admin',
          apiKeyId: keyRecord.id,
          isActive: true,
        },
        include: { apiKey: true },
      });
      console.log('✅ User and API key created!');
    }

    console.log('\n📝 Summary:');
    console.log(`   User: ${user.name} (${user.email})`);
    console.log(`   Role: ${user.role}`);
    console.log(`   API Key: ${ROD_API_KEY.substring(0, 20)}...`);
    console.log('\n✅ Setup complete! You can now use this API key to login.');

  } catch (error: any) {
    console.error('❌ Error setting up API key:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

setupRodApiKey()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Failed:', error);
    process.exit(1);
  });
