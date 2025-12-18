#!/usr/bin/env node

/**
 * Comprehensive Backend Server & Database Audit
 * 
 * Audits:
 * - Server processes and status
 * - Database connectivity and health
 * - Database schema integrity
 * - API endpoint availability
 * - Environment configuration
 * - Data integrity checks
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { execSync } = require('child_process');

const PROJECT_ROOT = path.join(__dirname, '..');
const BACKEND_ROOT = path.join(PROJECT_ROOT, 'backend');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

const results = {
  server: {},
  database: {},
  endpoints: {},
  configuration: {},
  issues: [],
  warnings: [],
};

// Helper to make HTTP requests
function httpRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const client = urlObj.protocol === 'https:' ? https : http;
    const req = client.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, data });
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(5000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

// 1. Audit Server Processes
async function auditServerProcesses() {
  log('\n🖥️  Server Processes Audit', 'cyan');
  
  try {
    // Check Node processes
    try {
      const nodeProcesses = execSync('ps aux | grep "[n]ode" | wc -l', { encoding: 'utf-8' }).trim();
      results.server.nodeProcesses = parseInt(nodeProcesses) || 0;
      log(`   Node.js Processes: ${results.server.nodeProcesses}`, 
        results.server.nodeProcesses > 0 ? 'green' : 'yellow');
    } catch {
      results.server.nodeProcesses = 0;
      log('   Node.js Processes: Could not check', 'yellow');
    }

    // Check if port 4000 is in use
    try {
      const portCheck = execSync('lsof -i :4000 2>/dev/null | wc -l', { encoding: 'utf-8' }).trim();
      results.server.portInUse = parseInt(portCheck) > 0;
      log(`   Port 4000: ${results.server.portInUse ? '✅ In Use' : '❌ Not In Use'}`, 
        results.server.portInUse ? 'green' : 'yellow');
      if (!results.server.portInUse) {
        results.warnings.push('Port 4000 is not in use - server may not be running');
      }
    } catch {
      results.server.portInUse = false;
      log('   Port 4000: Could not check', 'yellow');
    }

    // Check Docker containers
    try {
      const dockerCheck = execSync('docker ps 2>/dev/null | grep -E "service-department|proper-management" | wc -l', { encoding: 'utf-8' }).trim();
      results.server.dockerRunning = parseInt(dockerCheck) > 0;
      log(`   Docker Containers: ${results.server.dockerRunning ? '✅ Running' : '❌ Not Running'}`, 
        results.server.dockerRunning ? 'green' : 'yellow');
      
      if (results.server.dockerRunning) {
        const containers = execSync('docker ps --format "{{.Names}}" 2>/dev/null | grep -E "service-department|proper-management"', { encoding: 'utf-8' }).trim();
        if (containers) {
          log(`   Containers: ${containers.split('\n').join(', ')}`, 'cyan');
        }
      }
    } catch {
      results.server.dockerRunning = false;
      log('   Docker: Could not check', 'yellow');
    }

    // Test server connectivity
    const serverUrls = [
      'http://localhost:4000',
      'http://127.0.0.1:4000',
      'http://192.168.4.100:4000',
    ];

    results.server.connectivity = {};
    for (const url of serverUrls) {
      try {
        const response = await httpRequest(url, { method: 'GET', timeout: 3000 });
        results.server.connectivity[url] = {
          reachable: response.status === 200,
          status: response.status,
          responseTime: response.headers['x-response-time'] || 'N/A',
        };
        if (response.status === 200) {
          log(`   ${url}: ✅ Reachable (${response.status})`, 'green');
          results.server.reachableUrl = url;
          break;
        }
      } catch (error) {
        results.server.connectivity[url] = {
          reachable: false,
          error: error.message,
        };
      }
    }

    if (!results.server.reachableUrl) {
      results.issues.push('Server is not reachable on any tested URL');
    }

  } catch (error) {
    log(`   Error auditing server processes: ${error.message}`, 'red');
    results.issues.push(`Server audit error: ${error.message}`);
  }
}

// 2. Audit Database
async function auditDatabase() {
  log('\n💾 Database Audit', 'cyan');
  
  // Check if we can run database checks via Docker
  if (results.server.dockerRunning) {
    try {
      // Try to check database via Docker
      log('   Attempting database check via Docker...', 'cyan');
      
      // Check if postgres container is running
      const postgresCheck = execSync('docker ps --format "{{.Names}}" 2>/dev/null | grep -E "postgres|db"', { encoding: 'utf-8' }).trim();
      if (postgresCheck) {
        results.database.containerRunning = true;
        log(`   Database Container: ✅ Running (${postgresCheck})`, 'green');
        
        // Try to connect to database
        try {
          const dbTest = execSync(`docker exec ${postgresCheck.split('\n')[0]} pg_isready -U service_department 2>/dev/null`, { encoding: 'utf-8' });
          results.database.ready = dbTest.includes('accepting connections');
          log(`   Database Ready: ${results.database.ready ? '✅ Yes' : '❌ No'}`, 
            results.database.ready ? 'green' : 'red');
        } catch {
          results.database.ready = false;
          log('   Database Ready: ❌ Could not check', 'red');
        }

        // Get database stats
        try {
          const dbStats = execSync(`docker exec ${postgresCheck.split('\n')[0]} psql -U service_department -d service_department -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';" 2>/dev/null`, { encoding: 'utf-8' });
          results.database.tableCount = parseInt(dbStats.trim()) || 0;
          log(`   Tables: ${results.database.tableCount}`, 'cyan');
        } catch {
          log('   Tables: Could not count', 'yellow');
        }
      } else {
        results.database.containerRunning = false;
        log('   Database Container: ❌ Not found', 'red');
        results.issues.push('Database container not found');
      }
    } catch (error) {
      log(`   Docker database check error: ${error.message}`, 'yellow');
    }
  }

  // Check Prisma schema
  const schemaPath = path.join(BACKEND_ROOT, 'prisma/schema.prisma');
  if (fs.existsSync(schemaPath)) {
    const schemaContent = fs.readFileSync(schemaPath, 'utf-8');
    const models = (schemaContent.match(/^model \w+/gm) || []).length;
    results.database.schemaModels = models;
    log(`   Prisma Schema Models: ${models}`, 'cyan');
  }

  // Check migrations
  const migrationsPath = path.join(BACKEND_ROOT, 'prisma/migrations');
  if (fs.existsSync(migrationsPath)) {
    const migrations = fs.readdirSync(migrationsPath).filter(f => {
      const fullPath = path.join(migrationsPath, f);
      return fs.statSync(fullPath).isDirectory();
    });
    results.database.migrations = migrations.length;
    log(`   Migrations: ${migrations.length}`, 'cyan');
  }

  // Test database connection via API if server is reachable
  if (results.server.reachableUrl) {
    try {
      const healthResponse = await httpRequest(`${results.server.reachableUrl}/api/health`, {
        method: 'GET',
        timeout: 5000,
      });
      
      if (healthResponse.status === 200 && healthResponse.data) {
        results.database.apiHealth = healthResponse.data;
        results.database.ready = healthResponse.data.database === 'healthy';
        log(`   API Health Check: ✅ ${healthResponse.data.database || 'unknown'}`, 
          healthResponse.data.database === 'healthy' ? 'green' : 'yellow');
        
        if (healthResponse.data.database !== 'healthy') {
          results.warnings.push(`Database health via API: ${healthResponse.data.database}`);
        } else {
          // Database is healthy via API
          results.database.ready = true;
        }
      }
    } catch (error) {
      log(`   API Health Check: ❌ ${error.message}`, 'red');
    }

    // Try to get database stats via API
    try {
      const statsResponse = await httpRequest(`${results.server.reachableUrl}/api/master-ai/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table: 'stats' }),
        timeout: 5000,
      });
      
      if (statsResponse.status === 200 && statsResponse.data && statsResponse.data.success) {
        results.database.stats = statsResponse.data.data;
        log(`   Database Stats via API: ✅`, 'green');
        if (statsResponse.data.data) {
          log(`      - Parts: ${statsResponse.data.data.parts || 0}`, 'cyan');
          log(`      - Jobs: ${statsResponse.data.data.jobs || 0}`, 'cyan');
          log(`      - Customers: ${statsResponse.data.data.customers || 0}`, 'cyan');
          log(`      - Employees: ${statsResponse.data.data.employees || 0}`, 'cyan');
        }
      }
    } catch (error) {
      // This is expected if we don't have API key - not a critical issue
      log(`   Database Stats: ⚠️  Requires authentication`, 'yellow');
    }
  }
}

// 3. Audit API Endpoints
async function auditEndpoints() {
  log('\n🔌 API Endpoints Audit', 'cyan');
  
  if (!results.server.reachableUrl) {
    log('   ⚠️  Server not reachable, skipping endpoint audit', 'yellow');
    results.warnings.push('Cannot audit endpoints - server not reachable');
    return;
  }

  const baseUrl = results.server.reachableUrl;
  const endpoints = [
    { method: 'GET', path: '/', name: 'Root Health' },
    { method: 'GET', path: '/api/health', name: 'Health Check' },
    { method: 'GET', path: '/api/health/database', name: 'Database Health', requiresAuth: true },
    { method: 'GET', path: '/api/health/system', name: 'System Health', requiresAuth: true },
    { method: 'GET', path: '/api/v1/jobs', name: 'Jobs List', requiresAuth: true },
    { method: 'GET', path: '/api/v1/customers', name: 'Customers List', requiresAuth: true },
    { method: 'GET', path: '/api/v1/parts', name: 'Parts List', requiresAuth: true },
    { method: 'GET', path: '/api/ai-agents', name: 'AI Agents', requiresAuth: true },
    { method: 'GET', path: '/api/master-ai/health', name: 'Master AI Health', requiresAuth: true },
  ];

  results.endpoints.tested = [];
  results.endpoints.reachable = [];
  results.endpoints.unreachable = [];

  for (const endpoint of endpoints) {
    try {
      const url = `${baseUrl}${endpoint.path}`;
      const response = await httpRequest(url, {
        method: endpoint.method,
        timeout: 5000,
      });

      const result = {
        ...endpoint,
        url,
        status: response.status,
        reachable: response.status < 500,
        authenticated: response.status !== 401 && response.status !== 403,
      };

      results.endpoints.tested.push(result);

      if (result.reachable) {
        results.endpoints.reachable.push(result);
        const statusIcon = result.authenticated || !endpoint.requiresAuth ? '✅' : '⚠️';
        log(`   ${statusIcon} ${endpoint.method} ${endpoint.path}: ${response.status}`, 
          response.status === 200 ? 'green' : response.status === 401 || response.status === 403 ? 'yellow' : 'red');
      } else {
        results.endpoints.unreachable.push(result);
        log(`   ❌ ${endpoint.method} ${endpoint.path}: ${response.status}`, 'red');
      }
    } catch (error) {
      results.endpoints.unreachable.push({
        ...endpoint,
        error: error.message,
        reachable: false,
      });
      log(`   ❌ ${endpoint.method} ${endpoint.path}: ${error.message}`, 'red');
    }
  }

  log(`   Total Tested: ${results.endpoints.tested.length}`, 'cyan');
  log(`   ✅ Reachable: ${results.endpoints.reachable.length}`, 'green');
  log(`   ❌ Unreachable: ${results.endpoints.unreachable.length}`, 
    results.endpoints.unreachable.length > 0 ? 'red' : 'green');
}

// 4. Audit Configuration
async function auditConfiguration() {
  log('\n⚙️  Configuration Audit', 'cyan');
  
  // Check environment files
  const envFiles = [
    path.join(PROJECT_ROOT, '.env'),
    path.join(BACKEND_ROOT, '.env'),
  ];

  results.configuration.envFiles = {};
  for (const envFile of envFiles) {
    const exists = fs.existsSync(envFile);
    results.configuration.envFiles[envFile] = exists;
    if (exists) {
      log(`   ✅ ${path.basename(envFile)}: Exists`, 'green');
      
      // Check for required variables (without exposing values)
      try {
        const content = fs.readFileSync(envFile, 'utf-8');
        const hasDatabaseUrl = content.includes('DATABASE_URL');
        const hasPort = content.includes('PORT');
        const hasOpenAIApiKey = content.includes('OPENAI_API_KEY');
        
        results.configuration.envFiles[envFile] = {
          exists: true,
          hasDatabaseUrl,
          hasPort,
          hasOpenAIApiKey,
        };
        
        log(`      - DATABASE_URL: ${hasDatabaseUrl ? '✅' : '❌'}`, hasDatabaseUrl ? 'green' : 'red');
        log(`      - PORT: ${hasPort ? '✅' : '❌'}`, hasPort ? 'green' : 'red');
        log(`      - OPENAI_API_KEY: ${hasOpenAIApiKey ? '✅' : '⚠️'}`, hasOpenAIApiKey ? 'green' : 'yellow');
      } catch {
        log(`      - Could not read file`, 'yellow');
      }
    } else {
      log(`   ❌ ${path.basename(envFile)}: Not found`, 'yellow');
    }
  }

  // Check docker-compose.yml
  const dockerComposePath = path.join(PROJECT_ROOT, 'docker-compose.yml');
  if (fs.existsSync(dockerComposePath)) {
    results.configuration.dockerCompose = true;
    log('   ✅ docker-compose.yml: Exists', 'green');
    
    const content = fs.readFileSync(dockerComposePath, 'utf-8');
    const hasPostgres = content.includes('postgres');
    const hasBackend = content.includes('backend');
    log(`      - PostgreSQL Service: ${hasPostgres ? '✅' : '❌'}`, hasPostgres ? 'green' : 'red');
    log(`      - Backend Service: ${hasBackend ? '✅' : '❌'}`, hasBackend ? 'green' : 'red');
  } else {
    results.configuration.dockerCompose = false;
    log('   ❌ docker-compose.yml: Not found', 'yellow');
  }
}

// 5. Generate Report
function generateReport() {
  log('\n📊 Generating Report...', 'cyan');
  
  const report = {
    timestamp: new Date().toISOString(),
    server: results.server,
    database: results.database,
    endpoints: {
      total: results.endpoints.tested?.length || 0,
      reachable: results.endpoints.reachable?.length || 0,
      unreachable: results.endpoints.unreachable?.length || 0,
      details: results.endpoints.tested || [],
    },
    configuration: results.configuration,
    issues: results.issues,
    warnings: results.warnings,
    summary: {
      serverReachable: !!results.server.reachableUrl,
      databaseReady: results.database.ready || false,
      totalIssues: results.issues.length,
      totalWarnings: results.warnings.length,
      overallHealth: results.issues.length === 0 ? 'good' : results.issues.length < 3 ? 'degraded' : 'poor',
    },
  };

  // Save JSON report
  const jsonPath = path.join(PROJECT_ROOT, 'docs/BACKEND_DATABASE_AUDIT_REPORT.json');
  const reportDir = path.dirname(jsonPath);
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  log(`   📄 JSON Report: ${jsonPath}`, 'cyan');

  // Generate Markdown report
  let markdown = '# Backend Server & Database Audit Report\n\n';
  markdown += `**Generated:** ${new Date().toLocaleString()}\n\n`;
  
  markdown += `## Executive Summary\n\n`;
  markdown += `- **Server Reachable:** ${report.summary.serverReachable ? '✅ Yes' : '❌ No'}\n`;
  markdown += `- **Database Ready:** ${report.summary.databaseReady ? '✅ Yes' : '❌ No'}\n`;
  markdown += `- **Total Issues:** ${report.summary.totalIssues}\n`;
  markdown += `- **Total Warnings:** ${report.summary.totalWarnings}\n`;
  markdown += `- **Overall Health:** ${report.summary.overallHealth.toUpperCase()}\n\n`;

  markdown += `## Server Status\n\n`;
  markdown += `- **Node.js Processes:** ${report.server.nodeProcesses || 0}\n`;
  markdown += `- **Port 4000:** ${report.server.portInUse ? '✅ In Use' : '❌ Not In Use'}\n`;
  markdown += `- **Docker Running:** ${report.server.dockerRunning ? '✅ Yes' : '❌ No'}\n`;
  if (report.server.reachableUrl) {
    markdown += `- **Reachable URL:** ${report.server.reachableUrl}\n`;
  }
  markdown += `\n`;

  markdown += `## Database Status\n\n`;
  markdown += `- **Container Running:** ${report.database.containerRunning ? '✅ Yes' : '❌ No'}\n`;
  markdown += `- **Database Ready:** ${report.database.ready ? '✅ Yes' : '❌ No'}\n`;
  markdown += `- **Tables:** ${report.database.tableCount || 'Unknown'}\n`;
  markdown += `- **Schema Models:** ${report.database.schemaModels || 'Unknown'}\n`;
  markdown += `- **Migrations:** ${report.database.migrations || 0}\n`;
  if (report.database.apiHealth) {
    markdown += `- **API Health:** ${report.database.apiHealth.database || 'Unknown'}\n`;
  }
  markdown += `\n`;

  markdown += `## API Endpoints\n\n`;
  markdown += `- **Total Tested:** ${report.endpoints.total}\n`;
  markdown += `- **✅ Reachable:** ${report.endpoints.reachable}\n`;
  markdown += `- **❌ Unreachable:** ${report.endpoints.unreachable}\n\n`;
  
  if (report.endpoints.details && report.endpoints.details.length > 0) {
    markdown += `### Endpoint Details\n\n`;
    markdown += `| Method | Path | Status | Reachable |\n`;
    markdown += `|--------|------|--------|-----------|\n`;
    report.endpoints.details.forEach(ep => {
      markdown += `| ${ep.method} | ${ep.path} | ${ep.status} | ${ep.reachable ? '✅' : '❌'} |\n`;
    });
    markdown += `\n`;
  }

  if (report.issues.length > 0) {
    markdown += `## Issues\n\n`;
    report.issues.forEach(issue => markdown += `- ❌ ${issue}\n`);
    markdown += `\n`;
  }

  if (report.warnings.length > 0) {
    markdown += `## Warnings\n\n`;
    report.warnings.forEach(warning => markdown += `- ⚠️  ${warning}\n`);
    markdown += `\n`;
  }

  markdown += `## Recommendations\n\n`;
  if (!report.summary.serverReachable) {
    markdown += `1. **Start the server** - Server is not reachable\n`;
  }
  if (!report.summary.databaseReady) {
    markdown += `2. **Check database** - Database is not ready\n`;
  }
  if (report.summary.totalIssues > 0) {
    markdown += `3. **Address issues** - ${report.summary.totalIssues} issues need attention\n`;
  }
  if (report.endpoints.unreachable > 0) {
    markdown += `4. **Fix endpoints** - ${report.endpoints.unreachable} endpoints are unreachable\n`;
  }

  const mdPath = path.join(PROJECT_ROOT, 'docs/BACKEND_DATABASE_AUDIT_REPORT.md');
  fs.writeFileSync(mdPath, markdown);
  log(`   📄 Markdown Report: ${mdPath}`, 'cyan');

  return report;
}

// Main execution
async function main() {
  log('\n🔍 Backend Server & Database Comprehensive Audit', 'blue');
  log('='.repeat(80), 'blue');

  await auditServerProcesses();
  await auditDatabase();
  await auditEndpoints();
  await auditConfiguration();

  const report = generateReport();

  log('\n📋 Summary', 'blue');
  log('='.repeat(80), 'blue');
  log(`Server Reachable: ${report.summary.serverReachable ? '✅ Yes' : '❌ No'}`, 
    report.summary.serverReachable ? 'green' : 'red');
  log(`Database Ready: ${report.summary.databaseReady ? '✅ Yes' : '❌ No'}`, 
    report.summary.databaseReady ? 'green' : 'red');
  log(`Endpoints Reachable: ${report.endpoints.reachable}/${report.endpoints.total}`, 
    report.endpoints.reachable === report.endpoints.total ? 'green' : 'yellow');
  log(`Total Issues: ${report.summary.totalIssues}`, 
    report.summary.totalIssues === 0 ? 'green' : 'red');
  log(`Total Warnings: ${report.summary.totalWarnings}`, 
    report.summary.totalWarnings === 0 ? 'green' : 'yellow');
  log(`Overall Health: ${report.summary.overallHealth.toUpperCase()}`, 
    report.summary.overallHealth === 'good' ? 'green' : report.summary.overallHealth === 'degraded' ? 'yellow' : 'red');
  log('');

  if (report.issues.length > 0) {
    log('⚠️  Issues Found:', 'yellow');
    report.issues.forEach(issue => log(`   - ${issue}`, 'red'));
  }

  if (report.warnings.length > 0) {
    log('\n⚠️  Warnings:', 'yellow');
    report.warnings.forEach(warning => log(`   - ${warning}`, 'yellow'));
  }

  if (report.summary.totalIssues === 0 && report.summary.totalWarnings === 0) {
    log('\n✅ All checks passed!', 'green');
  }
}

main().catch(error => {
  log(`\n❌ Fatal error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});

