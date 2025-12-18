/**
 * Generate a new API key for a user
 */

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { generateApiKey, hashApiKey } from '../src/middleware/auth';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function generateKeyForUser(email: string) {
  try {
    const user = await prisma.user.findUnique({ 
      where: { email },
      include: { apiKey: true }
    });
    
    if (!user) {
      console.error(`❌ User not found: ${email}`);
      return;
    }
    
    console.log(`✅ User found: ${user.name} (${user.email})`);
    
    // Generate new API key
    const newKey = await generateApiKey();
    const hashedKey = await hashApiKey(newKey);
    
    // Deactivate old keys
    if (user.apiKey) {
      await prisma.apiKey.updateMany({
        where: { userId: user.id, isActive: true },
        data: { isActive: false },
      });
    }
    
    // Create new key
    const newApiKeyRecord = await prisma.apiKey.create({
      data: {
        name: `${user.name} API Key - ${new Date().toISOString()}`,
        key: hashedKey,
        userId: user.id,
        isActive: true,
      },
    });
    
    console.log('\n✅ New API Key created!');
    console.log('API Key ID:', newApiKeyRecord.id);
    console.log('API Key:', newKey);
    console.log('\n⚠️  IMPORTANT: Save this key now - it cannot be retrieved again!');
    
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

const email = process.argv[2] || 'rod@servicedepartment.com';
generateKeyForUser(email);









