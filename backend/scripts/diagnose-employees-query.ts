/**
 * Diagnose Employees Query
 * 
 * This script helps diagnose issues with the employees query by:
 * 1. Checking which fields exist in the database
 * 2. Testing the query with different field combinations
 * 3. Reporting missing columns
 */

import { PrismaClient } from '@prisma/client';
import { logger } from '../src/utils/logger';

const log = logger.withContext('DiagnoseEmployeesQuery');

async function diagnoseEmployeesQuery() {
  const prisma = new PrismaClient();
  
  try {
    log.info('Starting employees query diagnosis...');
    
    // Step 1: Test basic query (no includes)
    log.info('Testing basic query (no includes)...');
    try {
      const basicResult = await prisma.user.findMany({
        take: 1,
        select: {
          id: true,
          email: true,
          name: true,
        },
      });
      log.info('✅ Basic query works', { count: basicResult.length });
    } catch (error: any) {
      log.error('❌ Basic query failed', { error: error.message });
      throw error;
    }
    
    // Step 2: Test with employeeId field
    log.info('Testing query with employeeId field...');
    try {
      const withEmployeeId = await prisma.user.findMany({
        take: 1,
        select: {
          id: true,
          email: true,
          name: true,
          employeeId: true,
        },
      });
      log.info('✅ Query with employeeId works');
    } catch (error: any) {
      log.error('❌ Query with employeeId failed', { error: error.message });
      log.warn('The employee_id column may not exist in the database');
    }
    
    // Step 3: Test with apiKey relation
    log.info('Testing query with apiKey relation...');
    try {
      const withApiKey = await prisma.user.findMany({
        take: 1,
        include: {
          apiKey: {
            select: {
              id: true,
              name: true,
              lastUsedAt: true,
              isActive: true,
            },
          },
        },
      });
      log.info('✅ Query with apiKey relation works');
    } catch (error: any) {
      log.error('❌ Query with apiKey relation failed', { error: error.message });
      log.warn('The apiKey relation or its fields may not exist');
    }
    
    // Step 4: Test with licenses relation
    log.info('Testing query with licenses relation...');
    try {
      const withLicenses = await prisma.user.findMany({
        take: 1,
        include: {
          licenses: {
            where: { isActive: true },
          },
        },
      });
      log.info('✅ Query with licenses relation works');
    } catch (error: any) {
      log.error('❌ Query with licenses relation failed', { error: error.message });
      log.warn('The licenses relation may not exist');
    }
    
    // Step 5: Test with _count
    log.info('Testing query with _count...');
    try {
      const withCount = await prisma.user.findMany({
        take: 1,
        include: {
          _count: {
            select: {
              timeCards: true,
              jobAssignments: true,
            },
          },
        },
      });
      log.info('✅ Query with _count works');
    } catch (error: any) {
      log.error('❌ Query with _count failed', { error: error.message });
      log.warn('The timeCards or jobAssignments relations may not exist');
    }
    
    // Step 6: Test full query (as used in the route)
    log.info('Testing full query (as used in employees route)...');
    try {
      const fullQuery = await prisma.user.findMany({
        take: 1,
        include: {
          apiKey: {
            select: {
              id: true,
              name: true,
              lastUsedAt: true,
              isActive: true,
            },
          },
          licenses: {
            where: { isActive: true },
          },
          _count: {
            select: {
              timeCards: true,
              jobAssignments: true,
            },
          },
        },
        orderBy: {
          name: 'asc',
        },
      });
      log.info('✅ Full query works', { count: fullQuery.length });
    } catch (error: any) {
      log.error('❌ Full query failed', { error: error.message });
      log.warn('The fallback query should be used in the route');
    }
    
    // Step 7: Check database schema directly
    log.info('Checking database schema...');
    try {
      const tables = await prisma.$queryRaw<Array<{ table_name: string }>>`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'users'
      `;
      
      if (tables.length > 0) {
        log.info('✅ users table exists');
        
        // Check for specific columns
        const columns = await prisma.$queryRaw<Array<{ column_name: string }>>`
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_schema = 'public' 
          AND table_name = 'users'
          AND column_name IN ('employee_id', 'api_key_id', 'is_active')
        `;
        
        log.info('Found columns in users table', { 
          columns: columns.map(c => c.column_name) 
        });
      } else {
        log.warn('⚠️  users table not found');
      }
    } catch (error: any) {
      log.warn('Could not check database schema directly', { error: error.message });
    }
    
    log.info('✨ Diagnosis complete!');
    log.info('');
    log.info('Recommendations:');
    log.info('1. If any queries failed, run: npx prisma db push');
    log.info('2. Or use migrations: npx prisma migrate deploy');
    log.info('3. The employees route already has a fallback, so it should work even with missing columns');
    
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    log.error('Fatal error during diagnosis', { error: errorMessage });
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run if called directly
if (require.main === module) {
  diagnoseEmployeesQuery()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

export { diagnoseEmployeesQuery };


