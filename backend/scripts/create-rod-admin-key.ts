/**
 * Create Admin API Key for Rod
 * Generates a new API key and creates/updates Rod's user account
 */

import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { generateApiKey, hashApiKey } from '../src/middleware/auth';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const ROD_EMAIL = 'rod@servicedepartment.com';
const ROD_NAME = 'Rod';

async function createRodAdminKey() {
  try {
    console.log('🔧 Creating admin API key for Rod...\n');

    // Check if user exists
    let user = await prisma.user.findUnique({
      where: { email: ROD_EMAIL },
      include: { apiKey: true },
    });

    // Use the key from API_KEY.txt file, or generate a new one
    // This ensures consistency - if key exists in file, use it; otherwise generate new
    const API_KEY_FILE = path.join(__dirname, '..', '..', 'mobile', 'API_KEY.txt');
    let apiKey: string;
    
    try {
      const fs = require('fs');
      const keyFileContent = fs.readFileSync(API_KEY_FILE, 'utf-8');
      const keyMatch = keyFileContent.match(/tsd_[a-f0-9]{64}/i);
      if (keyMatch) {
        apiKey = keyMatch[0];
        console.log('   Using existing key from API_KEY.txt');
      } else {
        apiKey = await generateApiKey();
        console.log('   Generated new API key');
      }
    } catch (error) {
      // File doesn't exist or can't read it - generate new key
      apiKey = await generateApiKey();
      console.log('   Generated new API key (could not read API_KEY.txt)');
    }
    
    const hashedKey = await hashApiKey(apiKey);

    if (user) {
      console.log(`✅ User found: ${user.name} (${user.email})`);
      console.log(`   Role: ${user.role}`);
      
      // Check if user has an API key
      if (user.apiKeyId && user.apiKey) {
        console.log('   Updating existing API key...');
        
        // Update existing API key
        await prisma.apiKey.update({
          where: { id: user.apiKeyId },
          data: {
            key: hashedKey,
            name: `${ROD_NAME}'s API Key`,
            isActive: true,
            lastUsedAt: null,
          },
        });
        console.log('✅ API key updated!');
      } else {
        console.log('   Creating new API key...');
        
        // Create new API key and link to user
        const keyRecord = await prisma.apiKey.create({
          data: {
            key: hashedKey,
            name: `${ROD_NAME}'s API Key`,
            rateLimit: 1000,
            isActive: true,
          },
        });

        await prisma.user.update({
          where: { id: user.id },
          data: { apiKeyId: keyRecord.id },
        });
        console.log('✅ API key created and linked!');
      }

      // Ensure user is admin
      if (user.role !== 'admin') {
        console.log('   Updating role to admin...');
        await prisma.user.update({
          where: { id: user.id },
          data: { role: 'admin' },
        });
        console.log('✅ Role updated to admin!');
      }
    } else {
      console.log('   Creating new admin user...');
      
      // Create API key record
      const keyRecord = await prisma.apiKey.create({
        data: {
          key: hashedKey,
          name: `${ROD_NAME}'s API Key`,
          rateLimit: 1000,
          isActive: true,
        },
      });

      // Create admin user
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

    console.log('\n' + '='.repeat(60));
    console.log('✅ SUCCESS! Admin API key generated for Rod');
    console.log('='.repeat(60));
    console.log('\n📝 User Details:');
    console.log(`   Name: ${user.name}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Active: ${user.isActive}`);
    console.log('\n🔑 API KEY (SAVE THIS - IT WON\'T BE SHOWN AGAIN):');
    console.log(`   ${apiKey}`);
    console.log('\n💡 Use this API key to login to the mobile app!');
    console.log('='.repeat(60) + '\n');

    return apiKey;
  } catch (error: any) {
    console.error('❌ Error creating admin API key:', error);
    if (error.code) {
      console.error(`   Error code: ${error.code}`);
    }
    if (error.message) {
      console.error(`   Error message: ${error.message}`);
    }
    throw error;
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

// Run the script
createRodAdminKey()
  .then((apiKey) => {
    console.log('✅ Script completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });

