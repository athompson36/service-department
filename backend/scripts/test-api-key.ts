/**
 * Test API Key Verification
 */

import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { verifyApiKey, hashApiKey } from '../src/middleware/auth';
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

async function testApiKey() {
  const testKey = 'tsd_b76d7567405f0872cac67854e8abe78b8223040e3ab01a6888529b198ba7fe1e';
  
  try {
    console.log('Testing API key:', testKey.substring(0, 30) + '...');
    
    const keyRecord = await prisma.apiKey.findFirst({
      where: { name: "Rod's API Key" },
    });

    if (!keyRecord) {
      console.log('❌ No API key found in database');
      return;
    }

    console.log('Found key record:', keyRecord.id);
    console.log('Key hash preview:', keyRecord.key.substring(0, 20) + '...');
    
    const isValid = await verifyApiKey(testKey, keyRecord.key);
    console.log('Verification result:', isValid ? '✅ VALID' : '❌ INVALID');
    
    if (!isValid) {
      console.log('\n⚠️  Key does not match. Regenerating...');
      const newHash = await hashApiKey(testKey);
      await prisma.apiKey.update({
        where: { id: keyRecord.id },
        data: { key: newHash },
      });
      console.log('✅ Key hash updated in database');
      
      // Verify again
      const newKeyRecord = await prisma.apiKey.findUnique({
        where: { id: keyRecord.id },
      });
      const isValidAfter = await verifyApiKey(testKey, newKeyRecord!.key);
      console.log('Verification after update:', isValidAfter ? '✅ VALID' : '❌ INVALID');
    }
    
  } catch (error: any) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

testApiKey();









