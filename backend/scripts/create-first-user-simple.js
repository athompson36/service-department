/**
 * Simple script to create first user
 * Run with: node scripts/create-first-user-simple.js
 * 
 * This generates an API key and creates the first admin user
 */

const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

// Get DATABASE_URL from environment or use default
const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@service-department-db:5432/service_department';

console.log('Using database:', connectionString.replace(/:[^:@]+@/, ':****@')); // Hide password

async function createFirstUser() {
  const pool = new Pool({ connectionString });
  
  try {
    console.log('🔧 Creating first admin user...');

    // Check if users exist
    const userCheck = await pool.query('SELECT COUNT(*) FROM users');
    if (parseInt(userCheck.rows[0].count) > 0) {
      console.log('⚠️  Users already exist. Use the API to create more users.');
      const existing = await pool.query('SELECT email, name, role FROM users LIMIT 5');
      console.log('   Existing users:', existing.rows.map(u => `${u.name} (${u.email})`).join(', '));
      return;
    }

    // Generate API key
    const apiKey = crypto.randomBytes(32).toString('hex');
    const hashedKey = await bcrypt.hash(apiKey, 10);

    // Create API key record
    const keyResult = await pool.query(
      `INSERT INTO api_keys (id, key, name, rate_limit, is_active, created_at, updated_at)
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, NOW(), NOW())
       RETURNING id`,
      [hashedKey, "Rod's API Key", 1000, true]
    );
    const apiKeyId = keyResult.rows[0].id;

    // Create admin user
    const userResult = await pool.query(
      `INSERT INTO users (id, email, name, role, api_key_id, is_active, created_at, updated_at)
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, NOW(), NOW())
       RETURNING id, email, name, role`,
      ['rod@servicedepartment.com', 'Rod', 'admin', apiKeyId, true]
    );
    const user = userResult.rows[0];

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

  } catch (error) {
    console.error('❌ Error creating user:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

createFirstUser();

