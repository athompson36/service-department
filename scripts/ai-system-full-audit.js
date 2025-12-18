#!/usr/bin/env node

/**
 * Full AI System Audit
 * Comprehensive audit of all AI routes, services, and configurations
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// Read file content
function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    return null;
  }
}

// Find all files matching pattern
function findFiles(pattern, directory) {
  const results = [];
  function searchDir(dir) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist') {
            searchDir(fullPath);
          }
        } else if (entry.name.match(pattern)) {
          results.push(fullPath);
        }
      }
    } catch (error) {
      // Skip directories we can't read
    }
  }
  searchDir(directory);
  return results;
}

// Extract route definitions
function extractRoutes(routeFile) {
  const content = readFile(routeFile);
  if (!content) return [];

  const routes = [];
  
  // Match router.METHOD('path', ...)
  const routeRegex = /(\w+Router)\.(get|post|put|delete|patch)\(['"`]([^'"`]+)['"`]/g;
  let match;
  while ((match = routeRegex.exec(content)) !== null) {
    routes.push({
      router: match[1],
      method: match[2].toUpperCase(),
      path: match[3],
      file: path.relative(PROJECT_ROOT, routeFile),
    });
  }

  return routes;
}

// Check route registration in index.ts
function checkRouteRegistration() {
  const indexPath = path.join(PROJECT_ROOT, 'backend/src/index.ts');
  const content = readFile(indexPath);
  if (!content) return { error: 'Could not read index.ts' };

  const registrations = [];
  
  // Find all app.use and v1Router.use statements
  const useRegex = /(app|v1Router)\.use\(['"`]([^'"`]+)['"`],\s*(\w+Router)/g;
  let match;
  while ((match = useRegex.exec(content)) !== null) {
    registrations.push({
      type: match[1],
      mountPath: match[2],
      routerName: match[3],
    });
  }

  return registrations;
}

// Check if router is exported
function checkRouterExport(routeFile) {
  const content = readFile(routeFile);
  if (!content) return false;

  // Check for export const RouterName = Router()
  const exportRegex = /export\s+(const|let)\s+(\w+Router)\s*=\s*Router\(\)/;
  return exportRegex.test(content);
}

// Check imports in index.ts
function checkImports() {
  const indexPath = path.join(PROJECT_ROOT, 'backend/src/index.ts');
  const content = readFile(indexPath);
  if (!content) return [];

  const imports = [];
  const importRegex = /import\s+\{?\s*(\w+Router)\s*\}?\s+from\s+['"`]([^'"`]+)['"`]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    imports.push({
      routerName: match[1],
      from: match[2],
    });
  }

  return imports;
}

// Main audit function
function runAudit() {
  log('🔬 Full AI System Audit', 'blue');
  log('='.repeat(60), 'blue');

  // 1. Check route files
  log('\n📁 Route Files:', 'cyan');
  const routeFiles = findFiles(/\.ts$/, path.join(PROJECT_ROOT, 'backend/src/routes'));
  const aiRouteFiles = routeFiles.filter(f => 
    f.includes('master-ai') || 
    f.includes('ai-agents') || 
    f.includes('cost-savings')
  );

  aiRouteFiles.forEach(file => {
    const relativePath = path.relative(PROJECT_ROOT, file);
    log(`  ✅ ${relativePath}`, 'green');
    
    // Check if router is exported
    if (checkRouterExport(file)) {
      log(`     ✅ Router exported`, 'green');
    } else {
      log(`     ❌ Router NOT exported!`, 'red');
    }

    // Extract routes
    const routes = extractRoutes(file);
    routes.forEach(route => {
      log(`     ${route.method} ${route.path}`, 'cyan');
    });
  });

  // 2. Check imports in index.ts
  log('\n📥 Imports in index.ts:', 'cyan');
  const imports = checkImports();
  const aiImports = imports.filter(i => 
    i.routerName.includes('masterAI') || 
    i.routerName.includes('aiAgents') || 
    i.routerName.includes('costSavings')
  );

  aiImports.forEach(imp => {
    log(`  ✅ import { ${imp.routerName} } from "${imp.from}"`, 'green');
  });

  // 3. Check route registration
  log('\n🔗 Route Registration:', 'cyan');
  const registrations = checkRouteRegistration();
  const aiRegistrations = registrations.filter(r => 
    r.routerName.includes('masterAI') || 
    r.routerName.includes('aiAgents') || 
    r.routerName.includes('costSavings')
  );

  aiRegistrations.forEach(reg => {
    log(`  ✅ ${reg.type}.use("${reg.mountPath}", ${reg.routerName})`, 'green');
  });

  // 4. Check for issues
  log('\n🔍 Issue Detection:', 'cyan');
  const issues = [];

  // Check if master-ai routes exist
  const masterAIRoutes = extractRoutes(
    path.join(PROJECT_ROOT, 'backend/src/routes/master-ai.ts')
  );
  if (masterAIRoutes.length === 0) {
    issues.push('No routes found in master-ai.ts');
  } else {
    const chatStreamRoute = masterAIRoutes.find(r => r.path === '/chat/stream');
    if (!chatStreamRoute) {
      issues.push('POST /chat/stream route not found in master-ai.ts');
    }
  }

  // Check if cost-savings routes exist
  const costSavingsRoutes = extractRoutes(
    path.join(PROJECT_ROOT, 'backend/src/routes/cost-savings.ts')
  );
  if (costSavingsRoutes.length === 0) {
    issues.push('No routes found in cost-savings.ts');
  } else {
    const monthlyRoute = costSavingsRoutes.find(r => r.path === '/monthly');
    if (!monthlyRoute) {
      issues.push('GET /monthly route not found in cost-savings.ts');
    }
  }

  // Check registration order
  const indexContent = readFile(path.join(PROJECT_ROOT, 'backend/src/index.ts'));
  if (indexContent) {
    const masterAIPos = indexContent.indexOf('app.use("/api/master-ai"');
    const schedulingPos = indexContent.indexOf('app.use("/api", schedulingRouter');
    if (schedulingPos !== -1 && masterAIPos !== -1 && schedulingPos < masterAIPos) {
      issues.push('WARNING: schedulingRouter mounted at /api might intercept /api/master-ai requests');
    }
  }

  if (issues.length > 0) {
    log('\n⚠️  Issues Found:', 'yellow');
    issues.forEach(issue => log(`   - ${issue}`, 'red'));
  } else {
    log('\n✅ No issues found in code!', 'green');
  }

  // 5. Generate report
  const report = {
    timestamp: new Date().toISOString(),
    routeFiles: aiRouteFiles.map(f => path.relative(PROJECT_ROOT, f)),
    imports: aiImports,
    registrations: aiRegistrations,
    routes: {
      masterAI: extractRoutes(path.join(PROJECT_ROOT, 'backend/src/routes/master-ai.ts')),
      costSavings: extractRoutes(path.join(PROJECT_ROOT, 'backend/src/routes/cost-savings.ts')),
    },
    issues,
  };

  const reportPath = path.join(PROJECT_ROOT, 'docs/AI_SYSTEM_AUDIT.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  log(`\n📄 Detailed report saved to: ${reportPath}`, 'cyan');

  // 6. Recommendations
  log('\n💡 Recommendations:', 'cyan');
  log('  1. Verify server logs show router initialization messages', 'yellow');
  log('  2. Check if routes are registered before error handlers', 'yellow');
  log('  3. Verify Docker volume mount is working (code sync)', 'yellow');
  log('  4. Check if ts-node-dev is watching the correct files', 'yellow');
  log('  5. Try rebuilding the Docker container', 'yellow');
}

// Run the audit
runAudit();









