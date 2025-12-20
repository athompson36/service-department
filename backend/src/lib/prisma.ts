import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { encryptedFieldMiddleware } from '../utils/encryptedField';

const connectionString = process.env.DATABASE_URL!;

// Create a pg Pool for the adapter with connection settings
const pool = new Pool({
  connectionString,
  max: 20, // Maximum number of clients in the pool
  idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: 10000, // Return an error after 10 seconds if connection cannot be established
});

// Handle pool errors
pool.on('error', (err: Error) => {
  console.error('Unexpected error on idle database client', err);
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

// Add encryption middleware for automatic field encryption/decryption
// Only enable if ENCRYPTION_KEY is set
if (process.env.ENCRYPTION_KEY) {
  prisma.$use(encryptedFieldMiddleware());
}

// Export pool for health monitoring
export { pool };

// Get pool statistics for health monitoring
export function getPoolStats() {
  return {
    total: pool.totalCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount,
    active: pool.totalCount - pool.idleCount,
    usagePercentage: pool.totalCount > 0 ? ((pool.totalCount - pool.idleCount) / pool.totalCount) * 100 : 0,
  };
}

// Graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
  await pool.end();
});

export default prisma;

