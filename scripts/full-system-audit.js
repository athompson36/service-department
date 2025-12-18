/**
 * Full System Audit
 * Comprehensive audit of mobile app, macOS admin app, server, and database
 */

const fs = require('fs');
const path = require('path');

const auditResults = {
  mobile: { issues: [], warnings: [], info: [] },
  admin: { issues: [], warnings: [], info: [] },
  server: { issues: [], warnings: [], info: [] },
  database: { issues: [], warnings: [], info: [] },
  security: { issues: [], warnings: [], info: [] },
  performance: { issues: [], warnings: [], info: [] },
};

const projectRoot = path.join(__dirname, '..');

// Helper functions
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
      const stat = fs.statSync(filePath);
      if (stat.isDirectory() && !file.startsWith('.') && file !== 'node_modules') {
        findFiles(filePath, pattern, results);
      } else if (file.match(pattern)) {
        results.push(filePath);
      }
    }
  } catch (error) {
    // Directory doesn't exist or can't be read
  }
  return results;
}

function checkFileExists(filePath) {
  return fs.existsSync(filePath);
}

// Mobile App Audit
function auditMobileApp() {
  console.log('📱 Auditing Mobile App...');
  const mobileDir = path.join(projectRoot, 'mobile');
  
  // Check key files
  const keyFiles = [
    'App.tsx',
    'package.json',
    'app.json',
    'src/config/api.ts',
    'src/context/AuthContext.tsx',
  ];
  
  keyFiles.forEach(file => {
    const filePath = path.join(mobileDir, file);
    if (!checkFileExists(filePath)) {
      auditResults.mobile.issues.push(`Missing critical file: ${file}`);
    }
  });
  
  // Check for screens
  const screensDir = path.join(mobileDir, 'src/screens');
  if (checkFileExists(screensDir)) {
    const screens = fs.readdirSync(screensDir).filter(f => f.endsWith('.tsx'));
    auditResults.mobile.info.push(`Found ${screens.length} screen components`);
    
    // Check for common screens
    const commonScreens = ['LoginScreen', 'HomeScreen', 'JobsScreen', 'InvoicesScreen', 'QuotesScreen'];
    commonScreens.forEach(screen => {
      if (!screens.includes(`${screen}.tsx`)) {
        auditResults.mobile.warnings.push(`Missing common screen: ${screen}`);
      }
    });
  }
  
  // Check for services
  const servicesDir = path.join(mobileDir, 'src/services');
  if (checkFileExists(servicesDir)) {
    const services = fs.readdirSync(servicesDir).filter(f => f.endsWith('.ts'));
    auditResults.mobile.info.push(`Found ${services.length} service files`);
  }
  
  // Check package.json dependencies
  const packageJsonPath = path.join(mobileDir, 'package.json');
  if (checkFileExists(packageJsonPath)) {
    const packageJson = JSON.parse(readFile(packageJsonPath));
    const requiredDeps = ['expo', 'react-native', '@react-navigation/native', 'axios'];
    requiredDeps.forEach(dep => {
      if (!packageJson.dependencies?.[dep]) {
        auditResults.mobile.issues.push(`Missing required dependency: ${dep}`);
      }
    });
  }
  
  // Check for API configuration
  const apiConfigPath = path.join(mobileDir, 'src/config/api.ts');
  if (checkFileExists(apiConfigPath)) {
    const apiConfig = readFile(apiConfigPath);
    if (!apiConfig.includes('baseURL') && !apiConfig.includes('baseUrl')) {
      auditResults.mobile.warnings.push('API base URL may not be configured');
    }
    if (!apiConfig.includes('timeout')) {
      auditResults.mobile.warnings.push('API requests may not have timeout configured');
    }
  }
  
  // Check for error handling
  const authContextPath = path.join(mobileDir, 'src/context/AuthContext.tsx');
  if (checkFileExists(authContextPath)) {
    const authContext = readFile(authContextPath);
    if (!authContext.includes('try') || !authContext.includes('catch')) {
      auditResults.mobile.warnings.push('AuthContext may be missing error handling');
    }
  }
}

// macOS Admin App Audit
function auditAdminApp() {
  console.log('🖥️  Auditing macOS Admin App...');
  const adminDir = path.join(projectRoot, 'admin-app');
  
  // Check key files
  const keyFiles = [
    'src/App.jsx',
    'package.json',
    'src/main.js',
    'src/services/apiService.js',
  ];
  
  keyFiles.forEach(file => {
    const filePath = path.join(adminDir, file);
    if (!checkFileExists(filePath)) {
      auditResults.admin.issues.push(`Missing critical file: ${file}`);
    }
  });
  
  // Check for pages
  const pagesDir = path.join(adminDir, 'src/pages');
  if (checkFileExists(pagesDir)) {
    const pages = fs.readdirSync(pagesDir).filter(f => f.endsWith('.jsx'));
    auditResults.admin.info.push(`Found ${pages.length} page components`);
  }
  
  // Check package.json
  const packageJsonPath = path.join(adminDir, 'package.json');
  if (checkFileExists(packageJsonPath)) {
    const packageJson = JSON.parse(readFile(packageJsonPath));
    const requiredDeps = ['electron', 'react', 'react-router-dom', 'axios'];
    requiredDeps.forEach(dep => {
      if (!packageJson.dependencies?.[dep]) {
        auditResults.admin.issues.push(`Missing required dependency: ${dep}`);
      }
    });
  }
  
  // Check API service
  const apiServicePath = path.join(adminDir, 'src/services/apiService.js');
  if (checkFileExists(apiServicePath)) {
    const apiService = readFile(apiServicePath);
    if (!apiService.includes('baseURL') && !apiService.includes('baseUrl')) {
      auditResults.admin.warnings.push('API base URL may not be configured');
    }
  }
}

// Server Audit
function auditServer() {
  console.log('🖥️  Auditing Server...');
  const backendDir = path.join(projectRoot, 'backend');
  
  // Check key files
  const keyFiles = [
    'src/index.ts',
    'package.json',
    'prisma/schema.prisma',
    'src/lib/prisma.ts',
    'src/middleware/auth.ts',
  ];
  
  keyFiles.forEach(file => {
    const filePath = path.join(backendDir, file);
    if (!checkFileExists(filePath)) {
      auditResults.server.issues.push(`Missing critical file: ${file}`);
    }
  });
  
  // Check routes
  const routesDir = path.join(backendDir, 'src/routes');
  if (checkFileExists(routesDir)) {
    const routes = fs.readdirSync(routesDir).filter(f => f.endsWith('.ts'));
    auditResults.server.info.push(`Found ${routes.length} route files`);
    
    // Check for authentication on routes
    routes.forEach(routeFile => {
      const routePath = path.join(routesDir, routeFile);
      const routeContent = readFile(routePath);
      if (routeContent && !routeContent.includes('authenticateApiKey') && !routeFile.includes('health')) {
        auditResults.server.warnings.push(`Route ${routeFile} may not have authentication`);
      }
    });
  }
  
  // Check services
  const servicesDir = path.join(backendDir, 'src/services');
  if (checkFileExists(servicesDir)) {
    const services = fs.readdirSync(servicesDir).filter(f => f.endsWith('.ts'));
    auditResults.server.info.push(`Found ${services.length} service files`);
  }
  
  // Check middleware
  const middlewareDir = path.join(backendDir, 'src/middleware');
  if (checkFileExists(middlewareDir)) {
    const middleware = fs.readdirSync(middlewareDir).filter(f => f.endsWith('.ts'));
    auditResults.server.info.push(`Found ${middleware.length} middleware files`);
  }
  
  // Check environment configuration
  const envConfigPath = path.join(backendDir, 'src/config/env.ts');
  if (checkFileExists(envConfigPath)) {
    const envConfig = readFile(envConfigPath);
    const requiredEnvVars = ['DATABASE_URL', 'OPENAI_API_KEY'];
    requiredEnvVars.forEach(envVar => {
      if (!envConfig.includes(envVar)) {
        auditResults.server.warnings.push(`Environment variable ${envVar} may not be configured`);
      }
    });
  }
  
  // Check for rate limiting
  const indexPath = path.join(backendDir, 'src/index.ts');
  if (checkFileExists(indexPath)) {
    const indexContent = readFile(indexPath);
    if (!indexContent.includes('rateLimit') && !indexContent.includes('rate-limit')) {
      auditResults.server.warnings.push('Rate limiting may not be configured');
    }
  }
  
  // Check for CORS
  if (checkFileExists(indexPath)) {
    const indexContent = readFile(indexPath);
    if (!indexContent.includes('cors')) {
      auditResults.server.warnings.push('CORS may not be configured');
    }
  }
  
  // Check Prisma client initialization
  const prismaPath = path.join(backendDir, 'src/lib/prisma.ts');
  if (checkFileExists(prismaPath)) {
    const prismaContent = readFile(prismaPath);
    if (!prismaContent.includes('PrismaClient')) {
      auditResults.server.issues.push('Prisma client may not be properly initialized');
    }
  }
}

// Database Audit
function auditDatabase() {
  console.log('🗄️  Auditing Database...');
  const backendDir = path.join(projectRoot, 'backend');
  
  // Check schema file
  const schemaPath = path.join(backendDir, 'prisma/schema.prisma');
  if (!checkFileExists(schemaPath)) {
    auditResults.database.issues.push('Prisma schema file not found');
    return;
  }
  
  const schemaContent = readFile(schemaPath);
  
  // Check for key models
  const keyModels = ['User', 'Job', 'Customer', 'Invoice', 'Quote', 'Payment'];
  keyModels.forEach(model => {
    if (!schemaContent.includes(`model ${model}`)) {
      auditResults.database.issues.push(`Missing model: ${model}`);
    }
  });
  
  // Check for indexes
  if (!schemaContent.includes('@@index') && !schemaContent.includes('@@unique')) {
    auditResults.database.warnings.push('Schema may be missing indexes for performance');
  }
  
  // Check for relations
  if (!schemaContent.includes('@relation')) {
    auditResults.database.warnings.push('Schema may be missing relations between models');
  }
  
  // Check for migrations
  const migrationsDir = path.join(backendDir, 'prisma/migrations');
  if (checkFileExists(migrationsDir)) {
    const migrations = fs.readdirSync(migrationsDir);
    auditResults.database.info.push(`Found ${migrations.length} migration directories`);
  } else {
    auditResults.database.warnings.push('No migrations directory found - database may not be migrated');
  }
  
  // Check for sync fields
  if (schemaContent.includes('quickbooksSyncStatus')) {
    auditResults.database.info.push('QuickBooks sync fields found in schema');
  }
  if (schemaContent.includes('plaidAccessToken')) {
    auditResults.database.info.push('Plaid integration fields found in schema');
  }
}

// Security Audit
function auditSecurity() {
  console.log('🔒 Auditing Security...');
  const backendDir = path.join(projectRoot, 'backend');
  const mobileDir = path.join(projectRoot, 'mobile');
  const adminDir = path.join(projectRoot, 'admin-app');
  
  // Check for API key hashing
  const authPath = path.join(backendDir, 'src/middleware/auth.ts');
  if (checkFileExists(authPath)) {
    const authContent = readFile(authPath);
    if (!authContent.includes('bcrypt') && !authContent.includes('hash')) {
      auditResults.security.issues.push('API keys may not be hashed');
    }
  }
  
  // Check for rate limiting
  const indexPath = path.join(backendDir, 'src/index.ts');
  if (checkFileExists(indexPath)) {
    const indexContent = readFile(indexPath);
    if (!indexContent.includes('rateLimit')) {
      auditResults.security.warnings.push('Rate limiting may not be implemented');
    }
  }
  
  // Check for input validation
  const routesDir = path.join(backendDir, 'src/routes');
  if (checkFileExists(routesDir)) {
    const routes = fs.readdirSync(routesDir);
    let routesWithValidation = 0;
    routes.forEach(routeFile => {
      const routePath = path.join(routesDir, routeFile);
      const routeContent = readFile(routePath);
      if (routeContent && (routeContent.includes('req.body') || routeContent.includes('req.params'))) {
        if (!routeContent.includes('if (!') && !routeContent.includes('validate')) {
          routesWithValidation++;
        }
      }
    });
    if (routesWithValidation > 0) {
      auditResults.security.warnings.push(`Some routes may be missing input validation`);
    }
  }
  
  // Check for environment variables in code
  const allFiles = findFiles(backendDir, /\.ts$/);
  let foundSecrets = 0;
  allFiles.forEach(file => {
    const content = readFile(file);
    if (content && (content.includes('sk-') || content.includes('password') || content.includes('secret'))) {
      if (!content.includes('process.env') && !content.includes('env.')) {
        foundSecrets++;
      }
    }
  });
  if (foundSecrets > 0) {
    auditResults.security.issues.push(`Potential hardcoded secrets found in ${foundSecrets} files`);
  }
  
  // Check for HTTPS
  const mobileApiConfig = path.join(mobileDir, 'src/config/api.ts');
  if (checkFileExists(mobileApiConfig)) {
    const apiConfig = readFile(mobileApiConfig);
    if (apiConfig && apiConfig.includes('http://') && !apiConfig.includes('localhost')) {
      auditResults.security.warnings.push('Mobile app may be using HTTP instead of HTTPS');
    }
  }
}

// Performance Audit
function auditPerformance() {
  console.log('⚡ Auditing Performance...');
  const backendDir = path.join(projectRoot, 'backend');
  
  // Check for database connection pooling
  const prismaPath = path.join(backendDir, 'src/lib/prisma.ts');
  if (checkFileExists(prismaPath)) {
    const prismaContent = readFile(prismaPath);
    if (!prismaContent.includes('connection_limit') && !prismaContent.includes('pool')) {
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
      if (serviceContent && (serviceContent.includes('cache') || serviceContent.includes('Cache'))) {
        servicesWithCache++;
      }
    });
    if (servicesWithCache === 0) {
      auditResults.performance.warnings.push('No caching implementation found in services');
    }
  }
  
  // Check for pagination
  const routesDir = path.join(backendDir, 'src/routes');
  if (checkFileExists(routesDir)) {
    const routes = fs.readdirSync(routesDir);
    let routesWithPagination = 0;
    routes.forEach(routeFile => {
      const routePath = path.join(routesDir, routeFile);
      const routeContent = readFile(routePath);
      if (routeContent && routeContent.includes('findMany')) {
        if (!routeContent.includes('take') && !routeContent.includes('skip') && !routeContent.includes('limit')) {
          routesWithPagination++;
        }
      }
    });
    if (routesWithPagination > 0) {
      auditResults.performance.warnings.push(`${routesWithPagination} routes may be missing pagination`);
    }
  }
}

// Generate Report
function generateReport() {
  console.log('\n📊 Generating Audit Report...\n');
  
  const report = {
    timestamp: new Date().toISOString(),
    summary: {
      totalIssues: 0,
      totalWarnings: 0,
      totalInfo: 0,
    },
    results: auditResults,
  };
  
  // Count totals
  Object.keys(auditResults).forEach(category => {
    report.summary.totalIssues += auditResults[category].issues.length;
    report.summary.totalWarnings += auditResults[category].warnings.length;
    report.summary.totalInfo += auditResults[category].info.length;
  });
  
  // Save JSON report
  const reportPath = path.join(projectRoot, 'docs/AUDIT_REPORT.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  
  // Generate markdown report
  let markdown = '# Full System Audit Report\n\n';
  markdown += `**Generated:** ${new Date().toLocaleString()}\n\n`;
  markdown += `## Summary\n\n`;
  markdown += `- **Total Issues:** ${report.summary.totalIssues}\n`;
  markdown += `- **Total Warnings:** ${report.summary.totalWarnings}\n`;
  markdown += `- **Total Info:** ${report.summary.totalInfo}\n\n`;
  
  Object.keys(auditResults).forEach(category => {
    const categoryName = category.charAt(0).toUpperCase() + category.slice(1);
    markdown += `## ${categoryName}\n\n`;
    
    if (auditResults[category].issues.length > 0) {
      markdown += `### ❌ Issues (${auditResults[category].issues.length})\n\n`;
      auditResults[category].issues.forEach(issue => {
        markdown += `- ${issue}\n`;
      });
      markdown += '\n';
    }
    
    if (auditResults[category].warnings.length > 0) {
      markdown += `### ⚠️  Warnings (${auditResults[category].warnings.length})\n\n`;
      auditResults[category].warnings.forEach(warning => {
        markdown += `- ${warning}\n`;
      });
      markdown += '\n';
    }
    
    if (auditResults[category].info.length > 0) {
      markdown += `### ℹ️  Info (${auditResults[category].info.length})\n\n`;
      auditResults[category].info.forEach(info => {
        markdown += `- ${info}\n`;
      });
      markdown += '\n';
    }
  });
  
  const markdownPath = path.join(projectRoot, 'docs/AUDIT_REPORT.md');
  fs.writeFileSync(markdownPath, markdown);
  
  console.log('✅ Audit complete!');
  console.log(`📄 JSON Report: ${reportPath}`);
  console.log(`📄 Markdown Report: ${markdownPath}`);
  console.log(`\n📊 Summary:`);
  console.log(`   Issues: ${report.summary.totalIssues}`);
  console.log(`   Warnings: ${report.summary.totalWarnings}`);
  console.log(`   Info: ${report.summary.totalInfo}`);
}

// Run Audit
console.log('🔍 Starting Full System Audit...\n');
auditMobileApp();
auditAdminApp();
auditServer();
auditDatabase();
auditSecurity();
auditPerformance();
generateReport();









