/**
 * Diagnose Authentication Error
 * This script simulates the authentication middleware to find the exact error
 */

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { verifyApiKey } from '../src/middleware/auth';

// Copy of extractApiKey function for testing
function extractApiKey(req: any): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const parts = authHeader.split(' ');
    if (parts.length === 2) {
      return parts[1];
    }
  }
  return null;
}
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const API_KEY = 'tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349';

async function diagnose() {
  console.log('🔍 Diagnosing Authentication Error\n');
  console.log('='.repeat(60));

  try {
    // Step 1: Extract API key (simulate request)
    console.log('\n📝 Step 1: Extracting API key from request...');
    const mockReq = {
      headers: {
        authorization: `Bearer ${API_KEY}`,
      },
    } as any;
    
    const extractedKey = extractApiKey(mockReq);
    console.log('   ✅ Extracted:', extractedKey ? `${extractedKey.substring(0, 10)}...` : 'null');

    // Step 2: Find API keys
    console.log('\n📝 Step 2: Finding active API keys...');
    const apiKeys = await prisma.apiKey.findMany({
      where: {
        isActive: true,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } },
        ],
      },
    });
    console.log('   ✅ Found', apiKeys.length, 'active keys');

    // Step 3: Verify API key
    console.log('\n📝 Step 3: Verifying API key...');
    let matchedKey = null;
    for (const keyRecord of apiKeys) {
      try {
        const isValid = await verifyApiKey(extractedKey!, keyRecord.key);
        if (isValid) {
          matchedKey = keyRecord;
          console.log('   ✅ Key matched:', keyRecord.id);
          break;
        }
      } catch (verifyError: any) {
        console.error('   ❌ Error verifying key', keyRecord.id, ':', verifyError.message);
      }
    }

    if (!matchedKey) {
      console.log('\n❌ No matching key found');
      return;
    }

    // Step 4: Update last used
    console.log('\n📝 Step 4: Updating last used timestamp...');
    try {
      await prisma.apiKey.update({
        where: { id: matchedKey.id },
        data: { lastUsedAt: new Date() },
      });
      console.log('   ✅ Updated successfully');
    } catch (updateError: any) {
      console.error('   ❌ Update failed:', updateError.message);
      throw updateError;
    }

    // Step 5: Look up user
    console.log('\n📝 Step 5: Looking up user...');
    if (matchedKey.userId) {
      try {
        const user = await prisma.user.findUnique({
          where: { id: matchedKey.userId },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
          },
        });

        if (user) {
          console.log('   ✅ User found:', user.email);
          console.log('   ✅ User active:', user.isActive);
          console.log('   ✅ User role:', user.role);
        } else {
          console.log('   ⚠️  User not found');
        }
      } catch (userError: any) {
        console.error('   ❌ User lookup failed:', userError.message);
        console.error('   Stack:', userError.stack);
        throw userError;
      }
    } else {
      console.log('   ⚠️  No userId on API key');
    }

    console.log('\n✅ All steps completed successfully!');
    console.log('   The authentication should work. If it doesn\'t,');
    console.log('   the error is likely in the Express middleware setup.');

  } catch (error: any) {
    console.error('\n❌ DIAGNOSIS FAILED');
    console.error('Error:', error.message);
    console.error('Stack:', error.stack);
    if (error.code) {
      console.error('Code:', error.code);
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

diagnose();

