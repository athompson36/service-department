#!/usr/bin/env node

/**
 * E2E Audit Script for AI Agents
 * 
 * Comprehensive audit of:
 * - AI agent configurations
 * - Backend routes and services
 * - Mobile app UI integration
 * - Database endpoints
 * - API endpoint verification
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

// Extract AI agent IDs from config
function extractAgentIds() {
  const configPath = path.join(PROJECT_ROOT, 'backend/src/config/aiAgents.ts');
  const content = readFile(configPath);
  if (!content) return [];

  const agentIds = [];
  const agentIdRegex = /['"]([^'"]+)['"]:\s*\{/g;
  let match;
  while ((match = agentIdRegex.exec(content)) !== null) {
    if (match[1] !== 'id') {
      agentIds.push(match[1]);
    }
  }

  // Also check type definition
  const typeMatch = content.match(/type AgentId\s*=\s*([^;]+)/);
  if (typeMatch) {
    const typeContent = typeMatch[1];
    const quotedIds = typeContent.match(/['"]([^'"]+)['"]/g);
    if (quotedIds) {
      quotedIds.forEach(q => {
        const id = q.replace(/['"]/g, '');
        if (!agentIds.includes(id)) agentIds.push(id);
      });
    }
  }

  return [...new Set(agentIds)];
}

// Check backend routes
function auditBackendRoutes(agentIds) {
  log('\n📡 Backend Routes Audit', 'cyan');
  const routesPath = path.join(PROJECT_ROOT, 'backend/src/routes');
  const routeFiles = findFiles(/\.ts$/, routesPath);

  const findings = {
    aiAgentsRoutes: [],
    masterAIRoutes: [],
    serviceRoutes: [],
    missingRoutes: [],
  };

  // Check ai-agents.ts
  const aiAgentsRoute = readFile(path.join(routesPath, 'ai-agents.ts'));
  if (aiAgentsRoute) {
    const endpoints = [
      { method: 'GET', path: '/api/ai-agents', found: aiAgentsRoute.includes("router.get('/',") },
      { method: 'GET', path: '/api/ai-agents/:id', found: aiAgentsRoute.includes("router.get('/:id',") },
      { method: 'GET', path: '/api/ai-agents/:id/status', found: aiAgentsRoute.includes("router.get('/:id/status',") },
      { method: 'PUT', path: '/api/ai-agents/:id/context', found: aiAgentsRoute.includes("router.put('/:id/context',") },
      { method: 'POST', path: '/api/ai-agents/:id/test', found: aiAgentsRoute.includes("router.post('/:id/test',") },
      { method: 'POST', path: '/api/ai-agents/:id/test/stream', found: aiAgentsRoute.includes("router.post('/:id/test/stream',") },
    ];
    findings.aiAgentsRoutes = endpoints;
  }

  // Check master-ai.ts
  const masterAIRoute = readFile(path.join(routesPath, 'master-ai.ts'));
  if (masterAIRoute) {
    const endpoints = [
      { method: 'POST', path: '/api/master-ai/chat', found: masterAIRoute.includes("router.post('/chat',") || masterAIRoute.includes("masterAIRouter.post('/chat',") },
      { method: 'POST', path: '/api/master-ai/chat/stream', found: masterAIRoute.includes("router.post('/chat/stream',") || masterAIRoute.includes("masterAIRouter.post('/chat/stream',") },
      { method: 'POST', path: '/api/master-ai/execute-command', found: masterAIRoute.includes("router.post('/execute-command',") || masterAIRoute.includes("masterAIRouter.post('/execute-command',") },
      { method: 'POST', path: '/api/master-ai/execute-command/stream', found: masterAIRoute.includes("router.post('/execute-command/stream',") || masterAIRoute.includes("masterAIRouter.post('/execute-command/stream',") },
    ];
    findings.masterAIRoutes = endpoints;
  }

  // Check service files for AI agent usage
  const servicesPath = path.join(PROJECT_ROOT, 'backend/src/services');
  const serviceFiles = findFiles(/Service\.ts$/, servicesPath);
  
  agentIds.forEach(agentId => {
    const usedInServices = serviceFiles.filter(file => {
      const content = readFile(file);
      return content && (
        content.includes(`'${agentId}'`) ||
        content.includes(`"${agentId}"`) ||
        content.includes(`agentId: '${agentId}'`) ||
        content.includes(`agentId: "${agentId}"`)
      );
    });
    findings.serviceRoutes.push({
      agentId,
      usedIn: usedInServices.map(f => path.relative(PROJECT_ROOT, f)),
    });
  });

  return findings;
}

// Check mobile app UI integration
function auditMobileUI(agentIds) {
  log('\n📱 Mobile App UI Integration Audit', 'cyan');
  const mobilePath = path.join(PROJECT_ROOT, 'mobile/src');

  const findings = {
    screens: [],
    components: [],
    services: [],
    missingIntegrations: [],
  };

  // Find all screens
  const screens = findFiles(/Screen\.tsx$/, path.join(mobilePath, 'screens'));
  screens.forEach(screen => {
    const content = readFile(screen);
    if (content) {
      agentIds.forEach(agentId => {
        if (content.includes(agentId) || content.includes(agentId.replace('-', ''))) {
          findings.screens.push({
            screen: path.relative(PROJECT_ROOT, screen),
            agentId,
          });
        }
      });
    }
  });

  // Find all components
  const components = findFiles(/\.tsx$/, path.join(mobilePath, 'components'));
  components.forEach(component => {
    const content = readFile(component);
    if (content) {
      agentIds.forEach(agentId => {
        if (content.includes(agentId) || content.includes(agentId.replace('-', ''))) {
          findings.components.push({
            component: path.relative(PROJECT_ROOT, component),
            agentId,
          });
        }
      });
    }
  });

  // Check services
  const services = findFiles(/Service\.ts$/, path.join(mobilePath, 'services'));
  services.forEach(service => {
    const content = readFile(service);
    if (content && (content.includes('ai-agent') || content.includes('master-ai'))) {
      findings.services.push(path.relative(PROJECT_ROOT, service));
    }
  });

  // Check for Master AI Chat
  const masterAIChat = findFiles(/MasterAIChat/, mobilePath);
  findings.components.push(...masterAIChat.map(f => ({
    component: path.relative(PROJECT_ROOT, f),
    agentId: 'master-ai',
  })));

  return findings;
}

// Check database endpoints
function auditDatabaseEndpoints(agentIds) {
  log('\n💾 Database Endpoints Audit', 'cyan');
  const schemaPath = path.join(PROJECT_ROOT, 'backend/prisma/schema.prisma');
  const schema = readFile(schemaPath);

  const findings = {
    hasApiKeyModel: schema && schema.includes('model ApiKey'),
    hasUserModel: schema && schema.includes('model User'),
    agentRelatedFields: [],
  };

  // Check for any agent-related fields in models
  if (schema) {
    agentIds.forEach(agentId => {
      if (schema.includes(agentId)) {
        findings.agentRelatedFields.push(agentId);
      }
    });
  }

  return findings;
}

// Verify API endpoint registration
function verifyEndpointRegistration() {
  log('\n🔍 API Endpoint Registration Verification', 'cyan');
  const indexPath = path.join(PROJECT_ROOT, 'backend/src/index.ts');
  const content = readFile(indexPath);

  const findings = {
    masterAIRegistered: content && (content.includes('masterAIRouter') || content.includes('master-ai')),
    aiAgentsRegistered: content && (content.includes('aiAgentsRouter') || content.includes('ai-agents')),
    v1Routes: [],
    apiRoutes: [],
  };

  if (content) {
    // Check v1 routes
    if (content.includes("v1Router.use('/master-ai'")) {
      findings.v1Routes.push('/api/v1/master-ai');
    }
    if (content.includes("v1Router.use('/ai-agents'")) {
      findings.v1Routes.push('/api/v1/ai-agents');
    }

    // Check backward compatibility routes
    if (content.includes("app.use('/api/master-ai'")) {
      findings.apiRoutes.push('/api/master-ai');
    }
    if (content.includes("app.use('/api/ai-agents'")) {
      findings.apiRoutes.push('/api/ai-agents');
    }
  }

  return findings;
}

// Main audit function
function runAudit() {
  log('🔬 AI Agents E2E Audit', 'blue');
  log('='.repeat(60), 'blue');

  // Extract agent IDs
  const agentIds = extractAgentIds();
  log(`\n✅ Found ${agentIds.length} AI agents:`, 'green');
  agentIds.forEach(id => log(`   - ${id}`, 'cyan'));

  // Run audits
  const backendAudit = auditBackendRoutes(agentIds);
  const mobileAudit = auditMobileUI(agentIds);
  const dbAudit = auditDatabaseEndpoints(agentIds);
  const endpointVerification = verifyEndpointRegistration();

  // Generate report
  log('\n📊 Audit Report', 'blue');
  log('='.repeat(60), 'blue');

  // Backend Routes
  log('\n📡 Backend Routes:', 'cyan');
  log(`   AI Agents Routes: ${backendAudit.aiAgentsRoutes.filter(r => r.found).length}/${backendAudit.aiAgentsRoutes.length}`, 
    backendAudit.aiAgentsRoutes.every(r => r.found) ? 'green' : 'yellow');
  backendAudit.aiAgentsRoutes.forEach(route => {
    log(`     ${route.found ? '✅' : '❌'} ${route.method} ${route.path}`, route.found ? 'green' : 'red');
  });

  log(`   Master AI Routes: ${backendAudit.masterAIRoutes.filter(r => r.found).length}/${backendAudit.masterAIRoutes.length}`,
    backendAudit.masterAIRoutes.every(r => r.found) ? 'green' : 'yellow');
  backendAudit.masterAIRoutes.forEach(route => {
    log(`     ${route.found ? '✅' : '❌'} ${route.method} ${route.path}`, route.found ? 'green' : 'red');
  });

  // Mobile UI
  log('\n📱 Mobile UI Integration:', 'cyan');
  log(`   Screens: ${mobileAudit.screens.length}`, mobileAudit.screens.length > 0 ? 'green' : 'yellow');
  log(`   Components: ${mobileAudit.components.length}`, mobileAudit.components.length > 0 ? 'green' : 'yellow');
  log(`   Services: ${mobileAudit.services.length}`, mobileAudit.services.length > 0 ? 'green' : 'yellow');

  // Database
  log('\n💾 Database:', 'cyan');
  log(`   Has ApiKey Model: ${dbAudit.hasApiKeyModel ? '✅' : '❌'}`, dbAudit.hasApiKeyModel ? 'green' : 'red');
  log(`   Has User Model: ${dbAudit.hasUserModel ? '✅' : '❌'}`, dbAudit.hasUserModel ? 'green' : 'red');

  // Endpoint Registration
  log('\n🔍 Endpoint Registration:', 'cyan');
  log(`   Master AI: ${endpointVerification.masterAIRegistered ? '✅' : '❌'}`, 
    endpointVerification.masterAIRegistered ? 'green' : 'red');
  log(`   AI Agents: ${endpointVerification.aiAgentsRegistered ? '✅' : '❌'}`, 
    endpointVerification.aiAgentsRegistered ? 'green' : 'red');
  log(`   V1 Routes: ${endpointVerification.v1Routes.length}`, 
    endpointVerification.v1Routes.length > 0 ? 'green' : 'yellow');
  log(`   API Routes: ${endpointVerification.apiRoutes.length}`, 
    endpointVerification.apiRoutes.length > 0 ? 'green' : 'yellow');

  // Issues
  const issues = [];
  if (!backendAudit.masterAIRoutes.every(r => r.found)) {
    issues.push('Missing Master AI routes');
  }
  if (!endpointVerification.masterAIRegistered) {
    issues.push('Master AI router not registered in index.ts');
  }
  if (mobileAudit.components.filter(c => c.agentId === 'master-ai').length === 0) {
    issues.push('Master AI Chat component not found in mobile app');
  }

  if (issues.length > 0) {
    log('\n⚠️  Issues Found:', 'yellow');
    issues.forEach(issue => log(`   - ${issue}`, 'red'));
  } else {
    log('\n✅ No issues found!', 'green');
  }

  // Save detailed report
  const report = {
    timestamp: new Date().toISOString(),
    agentIds,
    backend: backendAudit,
    mobile: mobileAudit,
    database: dbAudit,
    endpoints: endpointVerification,
    issues,
  };

  const reportPath = path.join(PROJECT_ROOT, 'docs/AI_AGENTS_E2E_AUDIT.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  log(`\n📄 Detailed report saved to: ${reportPath}`, 'cyan');
}

// Run the audit
runAudit();









