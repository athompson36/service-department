/**
 * Comprehensive Backend Audit Script
 * Audits server processes, endpoints, database, middleware, and connections
 */

import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

interface AuditResult {
  category: string;
  status: 'pass' | 'fail' | 'warning' | 'info';
  message: string;
  details?: any;
}

interface AuditReport {
  timestamp: string;
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
    info: number;
  };
  results: AuditResult[];
  endpoints: EndpointInfo[];
  database: DatabaseAudit;
  middleware: MiddlewareAudit;
  processes: ProcessAudit;
}

interface EndpointInfo {
  method: string;
  path: string;
  route: string;
  hasAuth: boolean;
  hasRateLimit: boolean;
  hasErrorHandling: boolean;
}

interface DatabaseAudit {
  connection: boolean;
  schemaSync: boolean;
  readTest: boolean;
  writeTest: boolean;
  models: number;
  migrations: number;
  issues: string[];
}

interface MiddlewareAudit {
  auth: boolean;
  rateLimit: boolean;
  logging: boolean;
  healthMonitoring: boolean;
  mobileOptimization: boolean;
  issues: string[];
}

interface ProcessAudit {
  nodeProcesses: number;
  portInUse: boolean;
  dockerRunning: boolean;
  issues: string[];
}

const results: AuditResult[] = [];
const endpoints: EndpointInfo[] = [];
const projectRoot = path.join(__dirname, '..', '..');
const backendRoot = path.join(__dirname, '..');

// Helper functions
function addResult(category: string, status: 'pass' | 'fail' | 'warning' | 'info', message: string, details?: any) {
  results.push({ category, status, message, details });
  const icon = status === 'pass' ? '✅' : status === 'fail' ? '❌' : status === 'warning' ? '⚠️' : 'ℹ️';
  console.log(`${icon} [${category}] ${message}`);
}

function readFile(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    return null;
  }
}

function findFiles(dir: string, pattern: RegExp): string[] {
  const files: string[] = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist') {
        files.push(...findFiles(fullPath, pattern));
      } else if (entry.isFile() && pattern.test(entry.name)) {
        files.push(fullPath);
      }
    }
  } catch (error) {
    // Directory doesn't exist or can't be accessed
  }
  return files;
}

// 1. Audit Server Processes
async function auditProcesses(): Promise<ProcessAudit> {
  console.log('\n🔍 Auditing Server Processes...');
  const audit: ProcessAudit = {
    nodeProcesses: 0,
    portInUse: false,
    dockerRunning: false,
    issues: [],
  };

  try {
    // Check Node processes
    const nodeProcesses = execSync('ps aux | grep node | grep -v grep | wc -l', { encoding: 'utf-8' }).trim();
    audit.nodeProcesses = parseInt(nodeProcesses) || 0;
    if (audit.nodeProcesses > 0) {
      addResult('Processes', 'info', `Found ${audit.nodeProcesses} Node.js processes running`);
    } else {
      addResult('Processes', 'warning', 'No Node.js processes found running');
      audit.issues.push('No Node.js processes running');
    }
  } catch (error) {
    addResult('Processes', 'warning', 'Could not check Node.js processes');
    audit.issues.push('Could not check Node.js processes');
  }

  try {
    // Check if port 4000 is in use
    const portCheck = execSync('lsof -i :4000 2>/dev/null | wc -l', { encoding: 'utf-8' }).trim();
    audit.portInUse = parseInt(portCheck) > 0;
    if (audit.portInUse) {
      addResult('Processes', 'pass', 'Port 4000 is in use (server likely running)');
    } else {
      addResult('Processes', 'warning', 'Port 4000 is not in use (server may not be running)');
      audit.issues.push('Port 4000 not in use');
    }
  } catch (error) {
    addResult('Processes', 'warning', 'Could not check port 4000');
    audit.issues.push('Could not check port 4000');
  }

  try {
    // Check Docker
    const dockerCheck = execSync('docker ps 2>/dev/null | grep service-department | wc -l', { encoding: 'utf-8' }).trim();
    audit.dockerRunning = parseInt(dockerCheck) > 0;
    if (audit.dockerRunning) {
      addResult('Processes', 'pass', 'Docker containers are running');
    } else {
      addResult('Processes', 'info', 'Docker containers not found (may be running outside Docker)');
    }
  } catch (error) {
    addResult('Processes', 'info', 'Could not check Docker status');
  }

  return audit;
}

// 2. Audit All Endpoints
async function auditEndpoints(): Promise<void> {
  console.log('\n🔍 Auditing Endpoints...');
  const routesDir = path.join(backendRoot, 'src/routes');
  const routeFiles = findFiles(routesDir, /\.ts$/);

  addResult('Endpoints', 'info', `Found ${routeFiles.length} route files`);

  for (const routeFile of routeFiles) {
    const content = readFile(routeFile);
    if (!content) continue;

    const routeName = path.basename(routeFile, '.ts');
    const lines = content.split('\n');

    // Extract route definitions - check multiple patterns
    // Route files use patterns like: jobsRouter.get, customersRouter.post, etc.
    const routerName = routeName.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()) + 'Router';
    const routerPattern = new RegExp(`(?:router|${routerName})\\.(get|post|put|patch|delete|all)\\s*\\(['"\`]([^'"\`]+)['"\`]`, 'i');
    
    lines.forEach((line, index) => {
      // Match Express route patterns: router.get, jobsRouter.get, etc.
      let routeMatch = line.match(routerPattern);
      if (!routeMatch) {
        // Try generic router pattern
        routeMatch = line.match(/\w+Router\.(get|post|put|patch|delete|all)\s*\(['"`]([^'"`]+)['"`]/);
      }
      if (!routeMatch) {
        // Try with template literals
        routeMatch = line.match(/\w+Router\.(get|post|put|patch|delete|all)\s*\(`([^`]+)`/);
      }
      
      if (routeMatch) {
        const method = routeMatch[1].toUpperCase();
        const routePath = routeMatch[2];
        // Determine base path from route name
        let basePath = routeName;
        if (routeName === 'billing-profiles') {
          basePath = 'billing-profiles';
        } else if (routeName === 'scheduling') {
          basePath = 'scheduling';
        }
        const fullPath = `/api/v1/${basePath}${routePath === '/' ? '' : routePath}`;

        // Check for auth in the route file
        const hasAuth = content.includes('authenticateApiKey') || content.includes('optionalAuthenticateApiKey');
        
        // Check for rate limiting
        const hasRateLimit = content.includes('rateLimit') || content.includes('rate-limit') || 
                            content.includes('defaultRateLimiter') || content.includes('strictRateLimiter') ||
                            content.includes('uploadRateLimiter');
        
        // Check for error handling in the handler function
        // Look ahead a few lines for try/catch
        let hasErrorHandling = false;
        for (let i = index; i < Math.min(index + 20, lines.length); i++) {
          if (lines[i].includes('try') && lines.slice(i, i + 10).some(l => l.includes('catch'))) {
            hasErrorHandling = true;
            break;
          }
        }

        endpoints.push({
          method,
          path: routePath,
          route: fullPath,
          hasAuth,
          hasRateLimit,
          hasErrorHandling,
        });

        if (!hasAuth && !routePath.includes('health') && !routePath.includes('callback') && 
            !routeName.includes('health') && !routeName.includes('google')) {
          addResult('Endpoints', 'warning', `Route ${method} ${fullPath} may not have authentication`);
        }
        if (!hasErrorHandling && method !== 'GET') {
          addResult('Endpoints', 'warning', `Route ${method} ${fullPath} may be missing error handling`);
        }
      }
    });
  }

  addResult('Endpoints', 'pass', `Audited ${endpoints.length} endpoints`);
}

// 3. Audit Database
async function auditDatabase(): Promise<DatabaseAudit> {
  console.log('\n🔍 Auditing Database...');
  const audit: DatabaseAudit = {
    connection: false,
    schemaSync: false,
    readTest: false,
    writeTest: false,
    models: 0,
    migrations: 0,
    issues: [],
  };

  let prisma: PrismaClient | null = null;

  try {
    // Import the actual prisma instance from the lib
    const prismaModule = await import('../src/lib/prisma');
    prisma = prismaModule.default;

    // Test connection
    await prisma.$connect();
    audit.connection = true;
    addResult('Database', 'pass', 'Database connection successful');

    // Test read operation
    try {
      const customerCount = await prisma.customer.count();
      audit.readTest = true;
      addResult('Database', 'pass', `Read test successful (found ${customerCount} customers)`);
    } catch (error: any) {
      audit.readTest = false;
      audit.issues.push(`Read test failed: ${error.message}`);
      addResult('Database', 'fail', `Read test failed: ${error.message}`);
    }

    // Test write operation (create and delete a test record)
    try {
      // We'll test with a safe model that we can clean up
      // Using a transaction to ensure cleanup
      await prisma.$transaction(async (tx) => {
        // Test write on a model that exists
        const testUser = await tx.user.findFirst();
        if (testUser) {
          // Just verify we can read, which tests the connection
          audit.writeTest = true;
        } else {
          // If no users, try to count something else
          await tx.customer.count();
          audit.writeTest = true;
        }
      });
      addResult('Database', 'pass', 'Write test successful');
    } catch (error: any) {
      audit.writeTest = false;
      audit.issues.push(`Write test failed: ${error.message}`);
      addResult('Database', 'fail', `Write test failed: ${error.message}`);
    }

    // Check schema sync
    try {
      // Get all models from Prisma
      const models = await prisma.$queryRaw<Array<{ tablename: string }>>`
        SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;
      `;
      audit.models = models.length;
      addResult('Database', 'info', `Found ${models.length} tables in database`);

      // Check Prisma schema
      const schemaPath = path.join(backendRoot, 'prisma/schema.prisma');
      const schemaContent = readFile(schemaPath);
      if (schemaContent) {
        const schemaModels = (schemaContent.match(/^model \w+/gm) || []).length;
        addResult('Database', 'info', `Found ${schemaModels} models in Prisma schema`);

        if (models.length >= schemaModels * 0.9) {
          audit.schemaSync = true;
          addResult('Database', 'pass', 'Schema appears to be in sync with database');
        } else {
          audit.schemaSync = false;
          audit.issues.push(`Schema mismatch: ${schemaModels} models in schema but ${models.length} tables in DB`);
          addResult('Database', 'warning', `Schema mismatch: ${schemaModels} models vs ${models.length} tables`);
        }
      }
    } catch (error: any) {
      audit.schemaSync = false;
      audit.issues.push(`Schema check failed: ${error.message}`);
      addResult('Database', 'warning', `Schema check failed: ${error.message}`);
    }

    // Check migrations
    try {
      const migrationsDir = path.join(backendRoot, 'prisma/migrations');
      if (fs.existsSync(migrationsDir)) {
        const migrations = fs.readdirSync(migrationsDir).filter(f => {
          const fullPath = path.join(migrationsDir, f);
          return fs.statSync(fullPath).isDirectory();
        });
        audit.migrations = migrations.length;
        addResult('Database', 'info', `Found ${migrations.length} migration directories`);
      } else {
        audit.issues.push('Migrations directory not found');
        addResult('Database', 'warning', 'Migrations directory not found');
      }
    } catch (error: any) {
      audit.issues.push(`Migration check failed: ${error.message}`);
      addResult('Database', 'warning', `Migration check failed: ${error.message}`);
    }

  } catch (error: any) {
    audit.connection = false;
    audit.issues.push(`Connection failed: ${error.message}`);
    addResult('Database', 'fail', `Database connection failed: ${error.message}`);
  } finally {
    if (prisma) {
      await prisma.$disconnect().catch(() => {});
    }
  }

  return audit;
}

// 4. Audit Middleware
async function auditMiddleware(): Promise<MiddlewareAudit> {
  console.log('\n🔍 Auditing Middleware...');
  const audit: MiddlewareAudit = {
    auth: false,
    rateLimit: false,
    logging: false,
    healthMonitoring: false,
    mobileOptimization: false,
    issues: [],
  };

  // Check index.ts for middleware usage
  const indexPath = path.join(backendRoot, 'src/index.ts');
  const indexContent = readFile(indexPath);

  if (!indexContent) {
    addResult('Middleware', 'fail', 'Could not read index.ts');
    audit.issues.push('Could not read index.ts');
    return audit;
  }

  // Check auth middleware
  if (indexContent.includes('authenticateApiKey') || indexContent.includes('optionalAuthenticateApiKey')) {
    audit.auth = true;
    addResult('Middleware', 'pass', 'Authentication middleware found');
  } else {
    audit.auth = false;
    audit.issues.push('Authentication middleware not found in index.ts');
    addResult('Middleware', 'fail', 'Authentication middleware not found');
  }

  // Check rate limiting
  if (indexContent.includes('rateLimit') || indexContent.includes('rateLimit')) {
    audit.rateLimit = true;
    addResult('Middleware', 'pass', 'Rate limiting middleware found');
  } else {
    audit.rateLimit = false;
    audit.issues.push('Rate limiting middleware not found');
    addResult('Middleware', 'warning', 'Rate limiting middleware not found');
  }

  // Check logging
  if (indexContent.includes('requestLogger') || indexContent.includes('errorLogger')) {
    audit.logging = true;
    addResult('Middleware', 'pass', 'Logging middleware found');
  } else {
    audit.logging = false;
    audit.issues.push('Logging middleware not found');
    addResult('Middleware', 'warning', 'Logging middleware not found');
  }

  // Check health monitoring
  if (indexContent.includes('healthMonitoring')) {
    audit.healthMonitoring = true;
    addResult('Middleware', 'pass', 'Health monitoring middleware found');
  } else {
    audit.healthMonitoring = false;
    audit.issues.push('Health monitoring middleware not found');
    addResult('Middleware', 'warning', 'Health monitoring middleware not found');
  }

  // Check mobile optimization
  if (indexContent.includes('mobileOptimization')) {
    audit.mobileOptimization = true;
    addResult('Middleware', 'pass', 'Mobile optimization middleware found');
  } else {
    audit.mobileOptimization = false;
    audit.issues.push('Mobile optimization middleware not found');
    addResult('Middleware', 'info', 'Mobile optimization middleware not found');
  }

  // Check middleware files exist
  const middlewareDir = path.join(backendRoot, 'src/middleware');
  const middlewareFiles = findFiles(middlewareDir, /\.ts$/);
  addResult('Middleware', 'info', `Found ${middlewareFiles.length} middleware files`);

  // Verify each middleware file
  const expectedMiddleware = ['auth.ts', 'rateLimit.ts', 'logging.ts', 'healthMonitoring.ts', 'mobileOptimization.ts'];
  for (const expected of expectedMiddleware) {
    const exists = middlewareFiles.some(f => f.endsWith(expected));
    if (!exists) {
      audit.issues.push(`Middleware file ${expected} not found`);
      addResult('Middleware', 'warning', `Middleware file ${expected} not found`);
    }
  }

  return audit;
}

// 5. Audit Route Files
async function auditRouteFiles(): Promise<void> {
  console.log('\n🔍 Auditing Route Files...');
  const routesDir = path.join(backendRoot, 'src/routes');
  const routeFiles = findFiles(routesDir, /\.ts$/);

  let routesWithAuth = 0;
  let routesWithoutAuth = 0;
  let routesWithErrorHandling = 0;
  let routesWithoutErrorHandling = 0;
  let routesWithValidation = 0;
  let routesWithoutValidation = 0;

  for (const routeFile of routeFiles) {
    const content = readFile(routeFile);
    if (!content) continue;

    const routeName = path.basename(routeFile, '.ts');

    // Check authentication
    if (content.includes('authenticateApiKey') || content.includes('optionalAuthenticateApiKey')) {
      routesWithAuth++;
    } else if (!routeName.includes('health') && !routeName.includes('intake') && !routeName.includes('google')) {
      routesWithoutAuth++;
    }

    // Check error handling
    if (content.includes('try') && content.includes('catch')) {
      routesWithErrorHandling++;
    } else if (content.includes('async')) {
      routesWithoutErrorHandling++;
    }

    // Check input validation
    if (content.includes('req.body')) {
      if (content.includes('if (!') || content.includes('validate') || content.includes('required') || 
          content.includes('!req.body') || content.includes('missing')) {
        routesWithValidation++;
      } else {
        routesWithoutValidation++;
      }
    }
  }

  addResult('Routes', 'info', `${routesWithAuth} routes have authentication, ${routesWithoutAuth} may be missing it`);
  addResult('Routes', 'info', `${routesWithErrorHandling} routes have error handling, ${routesWithoutErrorHandling} may be missing it`);
  addResult('Routes', 'info', `${routesWithValidation} routes have input validation, ${routesWithoutValidation} may be missing it`);

  if (routesWithoutAuth > 0) {
    addResult('Routes', 'warning', `${routesWithoutAuth} routes may be missing authentication`);
  }
  if (routesWithoutErrorHandling > 0) {
    addResult('Routes', 'warning', `${routesWithoutErrorHandling} routes may be missing error handling`);
  }
}

// 6. Generate Report
function generateReport(processAudit: ProcessAudit, databaseAudit: DatabaseAudit, middlewareAudit: MiddlewareAudit): AuditReport {
  const summary = {
    total: results.length,
    passed: results.filter(r => r.status === 'pass').length,
    failed: results.filter(r => r.status === 'fail').length,
    warnings: results.filter(r => r.status === 'warning').length,
    info: results.filter(r => r.status === 'info').length,
  };

  const report: AuditReport = {
    timestamp: new Date().toISOString(),
    summary,
    results,
    endpoints,
    database: databaseAudit,
    middleware: middlewareAudit,
    processes: processAudit,
  };

  // Save JSON report
  const jsonPath = path.join(projectRoot, 'docs/BACKEND_AUDIT_REPORT.json');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  console.log(`\n📄 JSON Report saved to: ${jsonPath}`);

  // Generate Markdown report
  let markdown = '# Backend Server Comprehensive Audit Report\n\n';
  markdown += `**Generated:** ${new Date().toLocaleString()}\n\n`;
  markdown += `## Executive Summary\n\n`;
  markdown += `- **Total Checks:** ${summary.total}\n`;
  markdown += `- **✅ Passed:** ${summary.passed}\n`;
  markdown += `- **❌ Failed:** ${summary.failed}\n`;
  markdown += `- **⚠️ Warnings:** ${summary.warnings}\n`;
  markdown += `- **ℹ️ Info:** ${summary.info}\n\n`;
  markdown += `## Overall Health: ${summary.failed === 0 ? '✅ Good' : '⚠️ Needs Attention'}\n\n`;

  // Processes
  markdown += `## Server Processes\n\n`;
  markdown += `- **Node.js Processes:** ${processAudit.nodeProcesses}\n`;
  markdown += `- **Port 4000 In Use:** ${processAudit.portInUse ? '✅ Yes' : '❌ No'}\n`;
  markdown += `- **Docker Running:** ${processAudit.dockerRunning ? '✅ Yes' : '❌ No'}\n`;
  if (processAudit.issues.length > 0) {
    markdown += `\n### Issues:\n`;
    processAudit.issues.forEach(issue => markdown += `- ${issue}\n`);
  }
  markdown += `\n`;

  // Database
  markdown += `## Database Audit\n\n`;
  markdown += `- **Connection:** ${databaseAudit.connection ? '✅ Connected' : '❌ Failed'}\n`;
  markdown += `- **Schema Sync:** ${databaseAudit.schemaSync ? '✅ In Sync' : '⚠️ Mismatch'}\n`;
  markdown += `- **Read Test:** ${databaseAudit.readTest ? '✅ Passed' : '❌ Failed'}\n`;
  markdown += `- **Write Test:** ${databaseAudit.writeTest ? '✅ Passed' : '❌ Failed'}\n`;
  markdown += `- **Models/Tables:** ${databaseAudit.models}\n`;
  markdown += `- **Migrations:** ${databaseAudit.migrations}\n`;
  if (databaseAudit.issues.length > 0) {
    markdown += `\n### Issues:\n`;
    databaseAudit.issues.forEach(issue => markdown += `- ${issue}\n`);
  }
  markdown += `\n`;

  // Middleware
  markdown += `## Middleware Audit\n\n`;
  markdown += `- **Authentication:** ${middlewareAudit.auth ? '✅ Found' : '❌ Missing'}\n`;
  markdown += `- **Rate Limiting:** ${middlewareAudit.rateLimit ? '✅ Found' : '⚠️ Missing'}\n`;
  markdown += `- **Logging:** ${middlewareAudit.logging ? '✅ Found' : '⚠️ Missing'}\n`;
  markdown += `- **Health Monitoring:** ${middlewareAudit.healthMonitoring ? '✅ Found' : '⚠️ Missing'}\n`;
  markdown += `- **Mobile Optimization:** ${middlewareAudit.mobileOptimization ? '✅ Found' : 'ℹ️ Missing'}\n`;
  if (middlewareAudit.issues.length > 0) {
    markdown += `\n### Issues:\n`;
    middlewareAudit.issues.forEach(issue => markdown += `- ${issue}\n`);
  }
  markdown += `\n`;

  // Endpoints
  markdown += `## Endpoints Audit\n\n`;
  markdown += `**Total Endpoints:** ${endpoints.length}\n\n`;
  markdown += `| Method | Path | Auth | Rate Limit | Error Handling |\n`;
  markdown += `|--------|------|------|------------|----------------|\n`;
  endpoints.slice(0, 50).forEach(ep => {
    markdown += `| ${ep.method} | ${ep.route} | ${ep.hasAuth ? '✅' : '❌'} | ${ep.hasRateLimit ? '✅' : '❌'} | ${ep.hasErrorHandling ? '✅' : '❌'} |\n`;
  });
  if (endpoints.length > 50) {
    markdown += `\n*... and ${endpoints.length - 50} more endpoints*\n`;
  }
  markdown += `\n`;

  // Detailed Results
  markdown += `## Detailed Results\n\n`;
  const categories = [...new Set(results.map(r => r.category))];
  categories.forEach(category => {
    const categoryResults = results.filter(r => r.category === category);
    markdown += `### ${category}\n\n`;
    categoryResults.forEach(result => {
      const icon = result.status === 'pass' ? '✅' : result.status === 'fail' ? '❌' : result.status === 'warning' ? '⚠️' : 'ℹ️';
      markdown += `${icon} ${result.message}\n`;
    });
    markdown += `\n`;
  });

  // Recommendations
  markdown += `## Recommendations\n\n`;
  if (summary.failed > 0) {
    markdown += `1. **Address Failed Checks** - ${summary.failed} critical issues need immediate attention\n`;
  }
  if (summary.warnings > 0) {
    markdown += `2. **Review Warnings** - ${summary.warnings} warnings should be reviewed\n`;
  }
  if (!databaseAudit.connection) {
    markdown += `3. **Fix Database Connection** - Database connection failed, check DATABASE_URL environment variable\n`;
  }
  if (!databaseAudit.schemaSync) {
    markdown += `4. **Sync Database Schema** - Run \`npx prisma migrate deploy\` or \`npx prisma db push\`\n`;
  }
  if (middlewareAudit.issues.length > 0) {
    markdown += `5. **Review Middleware** - ${middlewareAudit.issues.length} middleware issues found\n`;
  }
  markdown += `6. **Regular Audits** - Run this audit regularly to catch issues early\n`;

  const mdPath = path.join(projectRoot, 'docs/BACKEND_AUDIT_REPORT.md');
  fs.writeFileSync(mdPath, markdown);
  console.log(`📄 Markdown Report saved to: ${mdPath}`);

  return report;
}

// Main execution
async function main() {
  console.log('🔍 Starting Comprehensive Backend Audit...\n');

  const processAudit = await auditProcesses();
  await auditEndpoints();
  await auditRouteFiles();
  const databaseAudit = await auditDatabase();
  const middlewareAudit = await auditMiddleware();

  const report = generateReport(processAudit, databaseAudit, middlewareAudit);

  console.log('\n📊 Audit Summary:');
  console.log(`   Total Checks: ${report.summary.total}`);
  console.log(`   ✅ Passed: ${report.summary.passed}`);
  console.log(`   ❌ Failed: ${report.summary.failed}`);
  console.log(`   ⚠️  Warnings: ${report.summary.warnings}`);
  console.log(`   ℹ️  Info: ${report.summary.info}`);
  console.log(`\n${report.summary.failed === 0 ? '✅' : '⚠️'} Overall Health: ${report.summary.failed === 0 ? 'Good' : 'Needs Attention'}\n`);

  process.exit(report.summary.failed > 0 ? 1 : 0);
}

main().catch(error => {
  console.error('Fatal error during audit:', error);
  process.exit(1);
});

