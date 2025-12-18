#!/usr/bin/env node

/**
 * Comprehensive UI and Endpoint Audit Tool
 * 
 * Audits:
 * - All mobile app screens
 * - All macOS admin app pages
 * - All API endpoints
 * - All navigation links
 * - All data points
 * - All UI elements
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..');
const MOBILE_SCREENS_DIR = path.join(PROJECT_ROOT, 'mobile/src/screens');
const ADMIN_PAGES_DIR = path.join(PROJECT_ROOT, 'admin-app/src/pages');
const BACKEND_ROUTES_DIR = path.join(PROJECT_ROOT, 'backend/src/routes');
const MOBILE_SERVICES_DIR = path.join(PROJECT_ROOT, 'mobile/src/services');
const ADMIN_SERVICES_DIR = path.join(PROJECT_ROOT, 'admin-app/src/services');

const auditResults = {
  mobile: {
    screens: [],
    issues: [],
    missingEndpoints: [],
    brokenLinks: [],
  },
  admin: {
    pages: [],
    issues: [],
    missingEndpoints: [],
    brokenLinks: [],
  },
  backend: {
    routes: [],
    endpoints: [],
    issues: [],
  },
  summary: {
    totalScreens: 0,
    totalPages: 0,
    totalEndpoints: 0,
    totalIssues: 0,
  },
};

/**
 * Extract API endpoints from a file
 */
function extractEndpoints(filePath, content) {
  const endpoints = [];
  const lines = content.split('\n');
  
  // Look for API calls: apiClient.get, apiClient.post, apiClient.put, apiClient.delete
  const apiCallRegex = /apiClient\.(get|post|put|delete|patch)\s*\(['"`]([^'"`]+)['"`]/g;
  let match;
  
  while ((match = apiCallRegex.exec(content)) !== null) {
    endpoints.push({
      method: match[1].toUpperCase(),
      path: match[2],
      file: path.relative(PROJECT_ROOT, filePath),
    });
  }
  
  // Also check for service calls
  const serviceCallRegex = /(jobService|customerService|quoteService|invoiceService|partService|supplierService|employeeService|aiAgentService|apiService)\.(\w+)\s*\(/g;
  while ((match = serviceCallRegex.exec(content)) !== null) {
    endpoints.push({
      method: 'SERVICE',
      service: match[1],
      function: match[2],
      file: path.relative(PROJECT_ROOT, filePath),
    });
  }
  
  return endpoints;
}

/**
 * Extract navigation links from a file
 */
function extractNavigationLinks(content) {
  const links = [];
  
  // Look for navigation.navigate calls
  const navigateRegex = /navigation\.navigate\s*\(['"`]([^'"`]+)['"`]/g;
  let match;
  
  while ((match = navigateRegex.exec(content)) !== null) {
    links.push(match[1]);
  }
  
  // Look for router.push calls (admin app)
  const routerPushRegex = /router\.push\s*\(['"`]([^'"`]+)['"`]/g;
  while ((match = routerPushRegex.exec(content)) !== null) {
    links.push(match[1]);
  }
  
  return links;
}

/**
 * Extract data points from a file
 */
function extractDataPoints(content) {
  const dataPoints = [];
  
  // Look for data access patterns
  const dataPatterns = [
    /\.(id|name|email|phone|address|total|amount|quantity|price|status|createdAt|updatedAt)\b/g,
    /item\.(\w+)/g,
    /job\.(\w+)/g,
    /customer\.(\w+)/g,
    /quote\.(\w+)/g,
    /invoice\.(\w+)/g,
  ];
  
  dataPatterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      if (!dataPoints.includes(match[1])) {
        dataPoints.push(match[1]);
      }
    }
  });
  
  return dataPoints;
}

/**
 * Audit mobile screens
 */
function auditMobileScreens() {
  console.log('\n📱 Auditing Mobile App Screens...\n');
  
  const screens = fs.readdirSync(MOBILE_SCREENS_DIR)
    .filter(file => file.endsWith('.tsx'))
    .map(file => ({
      name: file.replace('.tsx', ''),
      path: path.join(MOBILE_SCREENS_DIR, file),
    }));
  
  auditResults.mobile.screens = screens;
  auditResults.summary.totalScreens = screens.length;
  
  screens.forEach(screen => {
    try {
      const content = fs.readFileSync(screen.path, 'utf8');
      const endpoints = extractEndpoints(screen.path, content);
      const links = extractNavigationLinks(content);
      const dataPoints = extractDataPoints(content);
      
      console.log(`  ✓ ${screen.name}`);
      console.log(`    - Endpoints: ${endpoints.length}`);
      console.log(`    - Links: ${links.length}`);
      console.log(`    - Data Points: ${dataPoints.length}`);
      
      // Check for common issues
      if (!content.includes('useState') && !content.includes('useEffect')) {
        auditResults.mobile.issues.push({
          screen: screen.name,
          issue: 'No state management detected',
        });
      }
      
      if (!content.includes('apiClient') && !content.includes('Service')) {
        auditResults.mobile.issues.push({
          screen: screen.name,
          issue: 'No API calls detected',
        });
      }
      
    } catch (error) {
      auditResults.mobile.issues.push({
        screen: screen.name,
        issue: `Error reading file: ${error.message}`,
      });
    }
  });
}

/**
 * Audit admin pages
 */
function auditAdminPages() {
  console.log('\n🖥️  Auditing macOS Admin App Pages...\n');
  
  const pages = fs.readdirSync(ADMIN_PAGES_DIR)
    .filter(file => file.endsWith('.jsx'))
    .map(file => ({
      name: file.replace('.jsx', ''),
      path: path.join(ADMIN_PAGES_DIR, file),
    }));
  
  auditResults.admin.pages = pages;
  auditResults.summary.totalPages = pages.length;
  
  pages.forEach(page => {
    try {
      const content = fs.readFileSync(page.path, 'utf8');
      const endpoints = extractEndpoints(page.path, content);
      const links = extractNavigationLinks(content);
      const dataPoints = extractDataPoints(content);
      
      console.log(`  ✓ ${page.name}`);
      console.log(`    - Endpoints: ${endpoints.length}`);
      console.log(`    - Links: ${links.length}`);
      console.log(`    - Data Points: ${dataPoints.length}`);
      
      // Check for common issues
      if (!content.includes('useState') && !content.includes('useEffect')) {
        auditResults.admin.issues.push({
          page: page.name,
          issue: 'No state management detected',
        });
      }
      
      if (!content.includes('apiService') && !content.includes('apiClient')) {
        auditResults.admin.issues.push({
          page: page.name,
          issue: 'No API calls detected',
        });
      }
      
    } catch (error) {
      auditResults.admin.issues.push({
        page: page.name,
        issue: `Error reading file: ${error.message}`,
      });
    }
  });
}

/**
 * Audit backend routes
 */
function auditBackendRoutes() {
  console.log('\n🔌 Auditing Backend Routes...\n');
  
  const routeFiles = fs.readdirSync(BACKEND_ROUTES_DIR)
    .filter(file => file.endsWith('.ts'))
    .map(file => ({
      name: file.replace('.ts', ''),
      path: path.join(BACKEND_ROUTES_DIR, file),
    }));
  
  auditResults.backend.routes = routeFiles;
  
  routeFiles.forEach(route => {
    try {
      const content = fs.readFileSync(route.path, 'utf8');
      
      // Extract route definitions
      const routeRegex = /(get|post|put|delete|patch)\s*\(['"`]([^'"`]+)['"`]/gi;
      const endpoints = [];
      let match;
      
      while ((match = routeRegex.exec(content)) !== null) {
        endpoints.push({
          method: match[1].toUpperCase(),
          path: match[2],
          route: route.name,
        });
      }
      
      auditResults.backend.endpoints.push(...endpoints);
      auditResults.summary.totalEndpoints += endpoints.length;
      
      console.log(`  ✓ ${route.name}`);
      console.log(`    - Endpoints: ${endpoints.length}`);
      
    } catch (error) {
      auditResults.backend.issues.push({
        route: route.name,
        issue: `Error reading file: ${error.message}`,
      });
    }
  });
}

/**
 * Check service files for API mappings
 */
function auditServiceFiles() {
  console.log('\n🔗 Auditing Service Files...\n');
  
  // Mobile services
  if (fs.existsSync(MOBILE_SERVICES_DIR)) {
    const mobileServices = fs.readdirSync(MOBILE_SERVICES_DIR)
      .filter(file => file.endsWith('.ts'))
      .map(file => ({
        name: file.replace('.ts', ''),
        path: path.join(MOBILE_SERVICES_DIR, file),
      }));
    
    console.log(`  Mobile Services: ${mobileServices.length}`);
    mobileServices.forEach(service => {
      try {
        const content = fs.readFileSync(service.path, 'utf8');
        const endpoints = extractEndpoints(service.path, content);
        console.log(`    - ${service.name}: ${endpoints.length} endpoints`);
      } catch (error) {
        console.log(`    - ${service.name}: Error reading`);
      }
    });
  }
  
  // Admin services
  if (fs.existsSync(ADMIN_SERVICES_DIR)) {
    const adminServices = fs.readdirSync(ADMIN_SERVICES_DIR)
      .filter(file => file.endsWith('.js'))
      .map(file => ({
        name: file.replace('.js', ''),
        path: path.join(ADMIN_SERVICES_DIR, file),
      }));
    
    console.log(`  Admin Services: ${adminServices.length}`);
    adminServices.forEach(service => {
      try {
        const content = fs.readFileSync(service.path, 'utf8');
        const endpoints = extractEndpoints(service.path, content);
        console.log(`    - ${service.name}: ${endpoints.length} endpoints`);
      } catch (error) {
        console.log(`    - ${service.name}: Error reading`);
      }
    });
  }
}

/**
 * Generate report
 */
function generateReport() {
  console.log('\n' + '='.repeat(80));
  console.log('📊 AUDIT SUMMARY');
  console.log('='.repeat(80));
  
  console.log(`\n📱 Mobile App:`);
  console.log(`   - Total Screens: ${auditResults.summary.totalScreens}`);
  console.log(`   - Issues: ${auditResults.mobile.issues.length}`);
  
  console.log(`\n🖥️  macOS Admin App:`);
  console.log(`   - Total Pages: ${auditResults.summary.totalPages}`);
  console.log(`   - Issues: ${auditResults.admin.issues.length}`);
  
  console.log(`\n🔌 Backend:`);
  console.log(`   - Total Routes: ${auditResults.backend.routes.length}`);
  console.log(`   - Total Endpoints: ${auditResults.summary.totalEndpoints}`);
  console.log(`   - Issues: ${auditResults.backend.issues.length}`);
  
  // Issues
  if (auditResults.mobile.issues.length > 0) {
    console.log(`\n⚠️  Mobile App Issues:`);
    auditResults.mobile.issues.forEach(issue => {
      console.log(`   - ${issue.screen}: ${issue.issue}`);
    });
  }
  
  if (auditResults.admin.issues.length > 0) {
    console.log(`\n⚠️  Admin App Issues:`);
    auditResults.admin.issues.forEach(issue => {
      console.log(`   - ${issue.page}: ${issue.issue}`);
    });
  }
  
  if (auditResults.backend.issues.length > 0) {
    console.log(`\n⚠️  Backend Issues:`);
    auditResults.backend.issues.forEach(issue => {
      console.log(`   - ${issue.route}: ${issue.issue}`);
    });
  }
  
  // Save detailed report
  const reportPath = path.join(PROJECT_ROOT, 'docs', 'UI_ENDPOINT_AUDIT_REPORT.json');
  fs.writeFileSync(reportPath, JSON.stringify(auditResults, null, 2));
  console.log(`\n📄 Detailed report saved to: ${reportPath}`);
}

// Run audit
console.log('🔍 Starting Comprehensive UI and Endpoint Audit...\n');

auditMobileScreens();
auditAdminPages();
auditBackendRoutes();
auditServiceFiles();
generateReport();

console.log('\n✅ Audit complete!\n');









