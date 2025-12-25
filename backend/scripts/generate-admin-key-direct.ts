/**
 * Generate Admin API Key - Direct Database Approach
 * Creates an admin user and API key directly via database
 */

import { Pool } from 'pg';
import { generateApiKey, hashApiKey } from '../src/middleware/auth';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });

const ADMIN_EMAIL = 'rod@servicedepartment.com';
const ADMIN_NAME = 'Rod';

async function generateAdminApiKey() {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    console.log('🔧 Generating admin API key...\n');
    
    // Generate API key
    const apiKey = await generateApiKey();
    const hashedKey = await hashApiKey(apiKey);
    
    console.log('✅ API key generated');
    
    // Check if user exists
    const userResult = await client.query(
      'SELECT id, email, name, role, api_key_id FROM users WHERE email = $1',
      [ADMIN_EMAIL]
    );
    
    let userId: string;
    let apiKeyId: string;
    
    if (userResult.rows.length > 0) {
      // User exists
      userId = userResult.rows[0].id;
      console.log(`✅ User found: ${userResult.rows[0].name} (${userResult.rows[0].email})`);
      
      // Deactivate old API keys
      if (userResult.rows[0].api_key_id) {
        await client.query(
          'UPDATE api_keys SET is_active = false WHERE id = $1',
          [userResult.rows[0].api_key_id]
        );
      }
      
      // Create new API key
      const keyResult = await client.query(
        `INSERT INTO api_keys (id, key, name, rate_limit, is_active, created_at, updated_at)
         VALUES (gen_random_uuid()::text, $1, $2, $3, true, NOW(), NOW())
         RETURNING id`,
        [hashedKey, `${ADMIN_NAME}'s API Key`, 1000]
      );
      
      apiKeyId = keyResult.rows[0].id;
      
      // Update user with new API key and ensure admin role
      await client.query(
        'UPDATE users SET api_key_id = $1, role = $2, updated_at = NOW() WHERE id = $3',
        [apiKeyId, 'admin', userId]
      );
      
      console.log('✅ API key created and user updated');
    } else {
      // Create new user and API key
      console.log('   Creating new admin user...');
      
      // Create API key first
      const keyResult = await client.query(
        `INSERT INTO api_keys (id, key, name, rate_limit, is_active, created_at, updated_at)
         VALUES (gen_random_uuid()::text, $1, $2, $3, true, NOW(), NOW())
         RETURNING id`,
        [hashedKey, `${ADMIN_NAME}'s API Key`, 1000]
      );
      
      apiKeyId = keyResult.rows[0].id;
      
      // Create user
      const userResult2 = await client.query(
        `INSERT INTO users (id, email, name, role, api_key_id, is_active, created_at, updated_at)
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, true, NOW(), NOW())
         RETURNING id, email, name, role`,
        [ADMIN_EMAIL, ADMIN_NAME, 'admin', apiKeyId]
      );
      
      userId = userResult2.rows[0].id;
      console.log('✅ User and API key created');
    }
    
    await client.query('COMMIT');
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ SUCCESS! Admin API key generated');
    console.log('='.repeat(60));
    console.log('\n📝 User Details:');
    console.log(`   Email: ${ADMIN_EMAIL}`);
    console.log(`   Name: ${ADMIN_NAME}`);
    console.log(`   Role: admin`);
    console.log('\n🔑 API KEY (SAVE THIS - IT WON\'T BE SHOWN AGAIN):');
    console.log(`   ${apiKey}`);
    console.log('\n💡 Use this API key to authenticate API requests!');
    console.log('='.repeat(60) + '\n');
    
    return apiKey;
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('❌ Error generating admin API key:', error.message);
    if (error.stack) {
      console.error(error.stack);
    }
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run the script
generateAdminApiKey()
  .then(() => {
    console.log('✅ Script completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });

