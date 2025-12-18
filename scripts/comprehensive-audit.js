/**
 * Comprehensive System Audit
 * Deep analysis of mobile app, macOS admin app, server, and database
 */

const fs = require('fs');
const path = require('path');

const auditResults = {
  mobile: { critical: [], warnings: [], info: [], stats: {} },
  admin: { critical: [], warnings: [], info: [], stats: {} },
  server: { critical: [], warnings: [], info: [], stats: {} },
  database: { critical: [], warnings: [], info: [], stats: {} },
  security: { critical: [], warnings: [], info: [] },
  performance: { critical: [], warnings: [], info: [] },
  integration: { critical: [], warnings: [], info: [] },
};

const projectRoot = path.join(__dirname, '..');

function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    return null;
  }
}

function findFiles(dir, pattern, results = []) {
  try {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const filePath = path.join(dir, file);
      try {
        const stat = fs.statSync(filePath);
        if (stat.isDirectory() && !file.startsWith('.') && file !== 'node_modules' && file !== 'dist' && file !== 'build') {
          findFiles(filePath, pattern, results);
        } else if (file.match(pattern)) {
          results.push(filePath);
        }
      } catch (e) {
        // Skip if can't access
      }
    }
  } catch (error) {
    // Directory doesn't exist
  }
  return results;
}

function checkFileExists(filePath) {
  return fs.existsSync(filePath);
}

// Mobile App Deep Audit
function auditMobileApp() {
  console.log('📱 Auditing Mobile App...');
  const mobileDir = path.join(projectRoot, 'mobile');
  
  // Count files
  const screens = findFiles(path.join(mobileDir, 'src/screens'), /\.tsx?$/);
  const services = findFiles(path.join(mobileDir, 'src/services'), /\.ts$/);
  const components = findFiles(path.join(mobileDir, 'src/components'), /\.tsx?$/);
  const hooks = findFiles(path.join(mobileDir, 'src/hooks'), /\.ts$/);
  
  auditResults.mobile.stats = {
    screens: screens.length,
    services: services.length,
    components: components.length,
    hooks: hooks.length,
  };
  
  // Check App.tsx
  const appPath = path.join(mobileDir, 'App.tsx');
  if (checkFileExists(appPath)) {
    const appContent = readFile(appPath);
    if (!appContent.includes('NavigationContainer')) {
      auditResults.mobile.critical.push('App.tsx missing NavigationContainer');
    }
    if (!appContent.includes('AuthProvider')) {
      auditResults.mobile.critical.push('App.tsx missing AuthProvider');
    }
  }
  
  // Check API configuration
  const apiPath = path.join(mobileDir, 'src/config/api.ts');
  if (checkFileExists(apiPath)) {
    const apiContent = readFile(apiPath);
    if (!apiContent.includes('timeout')) {
      auditResults.mobile.warnings.push('API client missing timeout configuration');
    }
    if (apiContent.includes('http://') && !apiContent.includes('localhost') && !apiContent.includes('192.168')) {
      auditResults.mobile.warnings.push('API using HTTP instead of HTTPS (security risk)');
    }
  }
  
  // Check for error boundaries
  const hasErrorBoundary = findFiles(mobileDir, /ErrorBoundary|error.*boundary/i).length > 0;
  if (!hasErrorBoundary) {
    auditResults.mobile.warnings.push('No error boundary component found');
  }
  
  // Check package.json
  const packagePath = path.join(mobileDir, 'package.json');
  if (checkFileExists(packagePath)) {
    const pkg = JSON.parse(readFile(packagePath));
    const requiredDeps = ['expo', 'react-native', '@react-navigation/native'];
    requiredDeps.forEach(dep => {
      if (!pkg.dependencies?.[dep] && !pkg.devDependencies?.[dep]) {
        auditResults.mobile.critical.push(`Missing required dependency: ${dep}`);
      }
    });
  }
  
  auditResults.mobile.info.push(`Mobile app has ${screens.length} screens, ${services.length} services, ${components.length} components`);
}

// Admin App Deep Audit
function auditAdminApp() {
  console.log('🖥️  Auditing macOS Admin App...');
  const adminDir = path.join(projectRoot, 'admin-app');
  
  // Count files
  const pages = findFiles(path.join(adminDir, 'src/pages'), /\.jsx?$/);
  const components = findFiles(path.join(adminDir, 'src/components'), /\.jsx?$/);
  const services = findFiles(path.join(adminDir, 'src/services'), /\.js$/);
  
  auditResults.admin.stats = {
    pages: pages.length,
    components: components.length,
    services: services.length,
  };
  
  // Check main.js (Electron)
  const mainPath = path.join(adminDir, 'src/main.js');
  if (checkFileExists(mainPath)) {
    const mainContent = readFile(mainPath);
    if (!mainContent.includes('BrowserWindow')) {
      auditResults.admin.critical.push('main.js missing BrowserWindow setup');
    }
  }
  
  // Check package.json
  const packagePath = path.join(adminDir, 'package.json');
  if (checkFileExists(packagePath)) {
    const pkg = JSON.parse(readFile(packagePath));
    // Electron should be in devDependencies (correct)
    if (!pkg.devDependencies?.electron && !pkg.dependencies?.electron) {
      auditResults.admin.critical.push('Missing electron dependency');
    }
    if (!pkg.dependencies?.react) {
      auditResults.admin.critical.push('Missing react dependency');
    }
  }
  
  // Check API service
  const apiServicePath = path.join(adminDir, 'src/services/apiService.js');
  if (checkFileExists(apiServicePath)) {
    const apiContent = readFile(apiServicePath);
    if (!apiContent.includes('baseURL') && !apiContent.includes('baseUrl')) {
      auditResults.admin.warnings.push('API service missing base URL configuration');
    }
  }
  
  auditResults.admin.info.push(`Admin app has ${pages.length} pages, ${components.length} components, ${services.length} services`);
}

// Server Deep Audit
function auditServer() {
  console.log('🖥️  Auditing Server...');
  const backendDir = path.join(projectRoot, 'backend');
  
  // Count files
  const routes = findFiles(path.join(backendDir, 'src/routes'), /\.ts$/);
  const services = findFiles(path.join(backendDir, 'src/services'), /\.ts$/);
  const middleware = findFiles(path.join(backendDir, 'src/middleware'), /\.ts$/);
  
  auditResults.server.stats = {
    routes: routes.length,
    services: services.length,
    middleware: middleware.length,
  };
  
  // Check index.ts
  const indexPath = path.join(backendDir, 'src/index.ts');
  if (checkFileExists(indexPath)) {
    const indexContent = readFile(indexPath);
    
    // Check for essential middleware
    if (!indexContent.includes('cors')) {
      auditResults.server.critical.push('CORS middleware not configured');
    }
    if (!indexContent.includes('express.json')) {
      auditResults.server.critical.push('JSON body parser not configured');
    }
    if (!indexContent.includes('rateLimit') && !indexContent.includes('rate-limit')) {
      auditResults.server.warnings.push('Rate limiting middleware not found');
    }
    
    // Check route registration
    const routeImports = (indexContent.match(/import.*from.*routes/g) || []).length;
    auditResults.server.info.push(`Found ${routeImports} route imports in index.ts`);
  }
  
  // Audit each route file
  let routesWithAuth = 0;
  let routesWithoutAuth = 0;
  let routesWithPagination = 0;
  let routesWithoutPagination = 0;
  
  routes.forEach(routePath => {
    const routeContent = readFile(routePath);
    if (!routeContent) return;
    
    const routeName = path.basename(routePath);
    
    // Check authentication
    if (routeContent.includes('authenticateApiKey') || routeContent.includes('optionalAuthenticateApiKey')) {
      routesWithAuth++;
    } else if (!routeName.includes('health') && !routeName.includes('intake')) {
      routesWithoutAuth++;
      auditResults.server.warnings.push(`Route ${routeName} may not have authentication`);
    }
    
    // Check pagination
    if (routeContent.includes('findMany')) {
      if (routeContent.includes('take') || routeContent.includes('skip') || routeContent.includes('limit')) {
        routesWithPagination++;
      } else {
        routesWithoutPagination++;
        auditResults.server.warnings.push(`Route ${routeName} may be missing pagination`);
      }
    }
    
    // Check error handling
    if (routeContent.includes('async') && !routeContent.includes('try') && !routeContent.includes('catch')) {
      auditResults.server.warnings.push(`Route ${routeName} may be missing error handling`);
    }
  });
  
  auditResults.server.info.push(`${routesWithAuth} routes have authentication, ${routesWithoutAuth} may be missing it`);
  auditResults.server.info.push(`${routesWithPagination} routes have pagination, ${routesWithoutPagination} may be missing it`);
  
  // Check Prisma client
  const prismaPath = path.join(backendDir, 'src/lib/prisma.ts');
  if (checkFileExists(prismaPath)) {
    const prismaContent = readFile(prismaPath);
    if (!prismaContent.includes('PrismaClient')) {
      auditResults.server.critical.push('Prisma client not properly initialized');
    }
    if (!prismaContent.includes('connection') && !prismaContent.includes('pool')) {
      auditResults.server.warnings.push('Prisma may not have connection pooling configured');
    }
  }
  
  // Check environment config
  const envPath = path.join(backendDir, 'src/config/env.ts');
  if (checkFileExists(envPath)) {
    const envContent = readFile(envPath);
    const requiredVars = ['DATABASE_URL', 'OPENAI_API_KEY'];
    requiredVars.forEach(varName => {
      if (!envContent.includes(varName)) {
        auditResults.server.warnings.push(`Environment variable ${varName} may not be configured`);
      }
    });
  }
}

// Database Deep Audit
function auditDatabase() {
  console.log('🗄️  Auditing Database...');
  const backendDir = path.join(projectRoot, 'backend');
  const schemaPath = path.join(backendDir, 'prisma/schema.prisma');
  
  if (!checkFileExists(schemaPath)) {
    auditResults.database.critical.push('Prisma schema file not found');
    return;
  }
  
  const schemaContent = readFile(schemaPath);
  
  // Count models
  const models = (schemaContent.match(/^model \w+/gm) || []).length;
  auditResults.database.stats.models = models;
  
  // Check for key models
  const keyModels = ['User', 'Job', 'Customer', 'Invoice', 'Quote', 'Supplier', 'Part'];
  keyModels.forEach(model => {
    if (!schemaContent.includes(`model ${model}`)) {
      auditResults.database.critical.push(`Missing critical model: ${model}`);
    }
  });
  
  // Note: Payment is tracked via Invoice.paidAt and BankTransaction, not a separate model
  if (schemaContent.includes('paidAt') || schemaContent.includes('BankTransaction')) {
    auditResults.database.info.push('Payment tracking implemented via Invoice.paidAt and BankTransaction');
  }
  
  // Check for indexes
  const indexes = (schemaContent.match(/@@index|@@unique/g) || []).length;
  if (indexes < 5) {
    auditResults.database.warnings.push(`Schema may need more indexes (found ${indexes})`);
  }
  
  // Check for relations
  const relations = (schemaContent.match(/@relation/g) || []).length;
  auditResults.database.info.push(`Schema has ${relations} relations defined`);
  
  // Check migrations
  const migrationsDir = path.join(backendDir, 'prisma/migrations');
  if (checkFileExists(migrationsDir)) {
    const migrations = fs.readdirSync(migrationsDir).filter(f => 
      fs.statSync(path.join(migrationsDir, f)).isDirectory()
    );
    auditResults.database.stats.migrations = migrations.length;
    auditResults.database.info.push(`Found ${migrations.length} migration directories`);
  } else {
    auditResults.database.warnings.push('No migrations directory - database may not be migrated');
  }
  
  // Check for sync fields
  if (schemaContent.includes('quickbooksSyncStatus')) {
    auditResults.database.info.push('QuickBooks sync fields present');
  }
  if (schemaContent.includes('plaidAccessToken')) {
    auditResults.database.info.push('Plaid integration fields present');
  }
}

// Security Deep Audit
function auditSecurity() {
  console.log('🔒 Auditing Security...');
  const backendDir = path.join(projectRoot, 'backend');
  const mobileDir = path.join(projectRoot, 'mobile');
  
  // Check API key hashing
  const authPath = path.join(backendDir, 'src/middleware/auth.ts');
  if (checkFileExists(authPath)) {
    const authContent = readFile(authPath);
    if (!authContent.includes('bcrypt')) {
      auditResults.security.critical.push('API keys may not be hashed with bcrypt');
    }
    if (!authContent.includes('hashApiKey') && !authContent.includes('hash')) {
      auditResults.security.critical.push('API key hashing function not found');
    }
  }
  
  // Check for hardcoded secrets
  const allBackendFiles = findFiles(backendDir, /\.ts$/);
  let foundSecrets = [];
  allBackendFiles.forEach(file => {
    const content = readFile(file);
    if (content) {
      // Check for potential hardcoded API keys
      if (content.match(/sk-[a-zA-Z0-9]{32,}/) && !content.includes('process.env') && !content.includes('env.')) {
        foundSecrets.push(path.basename(file));
      }
      // Check for hardcoded passwords
      if (content.match(/password\s*[:=]\s*['"][^'"]{6,}['"]/i) && !content.includes('process.env')) {
        foundSecrets.push(path.basename(file));
      }
    }
  });
  if (foundSecrets.length > 0) {
    auditResults.security.critical.push(`Potential hardcoded secrets in: ${foundSecrets.join(', ')}`);
  }
  
  // Check HTTPS usage
  const mobileApiPath = path.join(mobileDir, 'src/config/api.ts');
  if (checkFileExists(mobileApiPath)) {
    const apiContent = readFile(mobileApiPath);
    if (apiContent.includes('http://') && !apiContent.includes('localhost') && !apiContent.includes('192.168')) {
      auditResults.security.warnings.push('Mobile app may use HTTP instead of HTTPS in production');
    }
  }
  
  // Check rate limiting
  const indexPath = path.join(backendDir, 'src/index.ts');
  if (checkFileExists(indexPath)) {
    const indexContent = readFile(indexPath);
    if (indexContent.includes('rateLimit') || indexContent.includes('rate-limit')) {
      auditResults.security.info.push('Rate limiting middleware found');
    } else {
      auditResults.security.warnings.push('Rate limiting may not be configured');
    }
  }
  
  // Check input validation
  const routesDir = path.join(backendDir, 'src/routes');
  if (checkFileExists(routesDir)) {
    const routes = fs.readdirSync(routesDir);
    let routesWithValidation = 0;
    routes.forEach(routeFile => {
      const routePath = path.join(routesDir, routeFile);
      const routeContent = readFile(routePath);
      if (routeContent && routeContent.includes('req.body')) {
        if (routeContent.includes('if (!') || routeContent.includes('validate') || routeContent.includes('required')) {
          routesWithValidation++;
        }
      }
    });
    auditResults.security.info.push(`${routesWithValidation} routes have input validation`);
  }
}

// Performance Audit
function auditPerformance() {
  console.log('⚡ Auditing Performance...');
  const backendDir = path.join(projectRoot, 'backend');
  
  // Check database connection pooling
  const prismaPath = path.join(backendDir, 'src/lib/prisma.ts');
  if (checkFileExists(prismaPath)) {
    const prismaContent = readFile(prismaPath);
    if (prismaContent.includes('connection_limit') || prismaContent.includes('pool') || prismaContent.includes('max')) {
      auditResults.performance.info.push('Database connection pooling configured');
    } else {
      auditResults.performance.warnings.push('Database connection pooling may not be configured');
    }
  }
  
  // Check for caching
  const servicesDir = path.join(backendDir, 'src/services');
  if (checkFileExists(servicesDir)) {
    const services = fs.readdirSync(servicesDir);
    let servicesWithCache = 0;
    services.forEach(serviceFile => {
      const servicePath = path.join(servicesDir, serviceFile);
      const serviceContent = readFile(servicePath);
      if (serviceContent && (serviceContent.includes('cache') || serviceContent.includes('Cache') || serviceContent.includes('TTL'))) {
        servicesWithCache++;
      }
    });
    if (servicesWithCache > 0) {
      auditResults.performance.info.push(`${servicesWithCache} services implement caching`);
    } else {
      auditResults.performance.warnings.push('No caching implementation found in services');
    }
  }
}

// Integration Audit
function auditIntegration() {
  console.log('🔗 Auditing Integrations...');
  const backendDir = path.join(projectRoot, 'backend');
  
  // Check Plaid integration
  const plaidServicePath = path.join(backendDir, 'src/services/plaidService.ts');
  if (checkFileExists(plaidServicePath)) {
    auditResults.integration.info.push('Plaid service found');
    const plaidContent = readFile(plaidServicePath);
    if (plaidContent.includes('plaidAccessToken')) {
      auditResults.integration.info.push('Plaid access token storage implemented');
    }
  } else {
    auditResults.integration.warnings.push('Plaid service not found');
  }
  
  // Check QuickBooks integration
  const qbServicePath = path.join(backendDir, 'src/services/quickbooksService.ts');
  if (checkFileExists(qbServicePath)) {
    auditResults.integration.info.push('QuickBooks service found');
  } else {
    auditResults.integration.warnings.push('QuickBooks service not found');
  }
  
  // Check AI agents
  const aiAgentsPath = path.join(backendDir, 'src/services/aiAgentService.ts');
  if (checkFileExists(aiAgentsPath)) {
    auditResults.integration.info.push('AI agents service found');
  }
  
  // Check routes for integrations
  const routesDir = path.join(backendDir, 'src/routes');
  if (checkFileExists(routesDir)) {
    const routes = fs.readdirSync(routesDir);
    const integrationRoutes = ['plaid', 'quickbooks', 'ai-agents', 'bank-accounts'];
    integrationRoutes.forEach(routeName => {
      if (routes.some(r => r.includes(routeName))) {
        auditResults.integration.info.push(`${routeName} routes found`);
      } else {
        auditResults.integration.warnings.push(`${routeName} routes not found`);
      }
    });
  }
}

// Generate Report
function generateReport() {
  console.log('\n📊 Generating Comprehensive Audit Report...\n');
  
  const report = {
    timestamp: new Date().toISOString(),
    summary: {
      critical: 0,
      warnings: 0,
      info: 0,
    },
    results: auditResults,
  };
  
  // Count totals
  Object.keys(auditResults).forEach(category => {
    if (Array.isArray(auditResults[category].critical)) {
      report.summary.critical += auditResults[category].critical.length;
    }
    if (Array.isArray(auditResults[category].warnings)) {
      report.summary.warnings += auditResults[category].warnings.length;
    }
    if (Array.isArray(auditResults[category].info)) {
      report.summary.info += auditResults[category].info.length;
    }
  });
  
  // Save JSON report
  const reportPath = path.join(projectRoot, 'docs/COMPREHENSIVE_AUDIT_REPORT.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  
  // Generate markdown report
  let markdown = '# Comprehensive System Audit Report\n\n';
  markdown += `**Generated:** ${new Date().toLocaleString()}\n\n`;
  markdown += `## Executive Summary\n\n`;
  markdown += `- **Critical Issues:** ${report.summary.critical}\n`;
  markdown += `- **Warnings:** ${report.summary.warnings}\n`;
  markdown += `- **Info Items:** ${report.summary.info}\n\n`;
  markdown += `## Overall Health: ${report.summary.critical === 0 ? '✅ Good' : '⚠️ Needs Attention'}\n\n`;
  
  Object.keys(auditResults).forEach(category => {
    const categoryName = category.charAt(0).toUpperCase() + category.slice(1);
    markdown += `## ${categoryName}\n\n`;
    
    // Stats
    if (auditResults[category].stats && Object.keys(auditResults[category].stats).length > 0) {
      markdown += `### Statistics\n\n`;
      Object.keys(auditResults[category].stats).forEach(stat => {
        markdown += `- **${stat}:** ${auditResults[category].stats[stat]}\n`;
      });
      markdown += '\n';
    }
    
    if (auditResults[category].critical && auditResults[category].critical.length > 0) {
      markdown += `### ❌ Critical Issues (${auditResults[category].critical.length})\n\n`;
      auditResults[category].critical.forEach(issue => {
        markdown += `- ${issue}\n`;
      });
      markdown += '\n';
    }
    
    if (auditResults[category].warnings && auditResults[category].warnings.length > 0) {
      markdown += `### ⚠️  Warnings (${auditResults[category].warnings.length})\n\n`;
      auditResults[category].warnings.forEach(warning => {
        markdown += `- ${warning}\n`;
      });
      markdown += '\n';
    }
    
    if (auditResults[category].info && auditResults[category].info.length > 0) {
      markdown += `### ℹ️  Information (${auditResults[category].info.length})\n\n`;
      auditResults[category].info.forEach(info => {
        markdown += `- ${info}\n`;
      });
      markdown += '\n';
    }
  });
  
  markdown += `## Recommendations\n\n`;
  if (report.summary.critical > 0) {
    markdown += `1. **Address Critical Issues First** - ${report.summary.critical} critical issues need immediate attention\n`;
  }
  if (report.summary.warnings > 0) {
    markdown += `2. **Review Warnings** - ${report.summary.warnings} warnings should be reviewed and addressed\n`;
  }
  markdown += `3. **Regular Audits** - Run this audit regularly to catch issues early\n`;
  markdown += `4. **Security Review** - Ensure all security recommendations are implemented\n`;
  markdown += `5. **Performance Optimization** - Review performance warnings for optimization opportunities\n`;
  
  const markdownPath = path.join(projectRoot, 'docs/COMPREHENSIVE_AUDIT_REPORT.md');
  fs.writeFileSync(markdownPath, markdown);
  
  console.log('✅ Comprehensive audit complete!');
  console.log(`📄 JSON Report: ${reportPath}`);
  console.log(`📄 Markdown Report: ${markdownPath}`);
  console.log(`\n📊 Summary:`);
  console.log(`   Critical Issues: ${report.summary.critical}`);
  console.log(`   Warnings: ${report.summary.warnings}`);
  console.log(`   Info: ${report.summary.info}`);
  console.log(`\n${report.summary.critical === 0 ? '✅' : '⚠️'} Overall Health: ${report.summary.critical === 0 ? 'Good' : 'Needs Attention'}`);
}

// Run Audit
console.log('🔍 Starting Comprehensive System Audit...\n');
auditMobileApp();
auditAdminApp();
auditServer();
auditDatabase();
auditSecurity();
auditPerformance();
auditIntegration();
generateReport();









