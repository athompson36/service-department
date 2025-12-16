/**
 * Fix Rod's API Key Hash
 * Updates the hash in the database to match the key from API_KEY.txt
 */

import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { hashApiKey, verifyApiKey } from '../src/middleware/auth';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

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
// Try multiple possible paths for API_KEY.txt
const possiblePaths = [
  path.join(__dirname, '..', '..', 'mobile', 'API_KEY.txt'),
  path.join(__dirname, '..', '..', '..', 'mobile', 'API_KEY.txt'),
  '/app/../mobile/API_KEY.txt',
  '/mobile/API_KEY.txt',
];

async function fixRodApiKey() {
  try {
    console.log('🔧 Fixing Rod\'s API key hash...\n');

    // Read API key from file or use the one from API_KEY.txt
    let apiKey: string = 'tsd_b76d7567405f0872cac67854e8abe78b8223040e3ab01a6888529b198ba7fe1e';
    
    // Try to read from file
    for (const filePath of possiblePaths) {
      try {
        if (fs.existsSync(filePath)) {
          const keyFileContent = fs.readFileSync(filePath, 'utf-8');
          const keyMatch = keyFileContent.match(/tsd_[a-f0-9]{64}/i);
          if (keyMatch) {
            apiKey = keyMatch[0];
            console.log('✅ Found API key in file:', apiKey.substring(0, 30) + '...');
            break;
          }
        }
      } catch (error) {
        // Try next path
        continue;
      }
    }
    
    console.log('Using API key:', apiKey.substring(0, 30) + '...');

    // Find Rod's user
    const user = await prisma.user.findUnique({
      where: { email: ROD_EMAIL },
      include: { apiKey: true },
    });

    if (!user) {
      console.error('❌ User not found:', ROD_EMAIL);
      return;
    }

    if (!user.apiKeyId || !user.apiKey) {
      console.error('❌ User does not have an API key linked');
      return;
    }

    console.log('✅ Found user:', user.name);
    console.log('   API Key ID:', user.apiKey.id);

    // Test current hash
    const currentValid = await verifyApiKey(apiKey, user.apiKey.key);
    if (currentValid) {
      console.log('✅ API key hash is already correct!');
      return;
    }

    console.log('⚠️  Current hash does not match. Updating...');

    // Generate new hash for the key
    const newHash = await hashApiKey(apiKey);

    // Update the hash in database
    await prisma.apiKey.update({
      where: { id: user.apiKey.id },
      data: { key: newHash },
    });

    console.log('✅ Hash updated in database');

    // Verify it works
    const updatedKey = await prisma.apiKey.findUnique({
      where: { id: user.apiKey.id },
    });

    const isValid = await verifyApiKey(apiKey, updatedKey!.key);
    if (isValid) {
      console.log('✅ Verification successful! API key is now working.');
    } else {
      console.error('❌ Verification failed after update. Something is wrong.');
    }

  } catch (error: any) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

fixRodApiKey()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Failed:', error);
    process.exit(1);
  });

