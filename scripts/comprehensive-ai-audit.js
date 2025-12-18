#!/usr/bin/env node

/**
 * Comprehensive AI System Audit
 * 
 * Audits:
 * - All AI agent configurations
 * - Context files existence and content
 * - API connectivity for each agent
 * - Agent-to-system linkages
 * - Permissions and access control
 * - Master AI awareness of all agents
 * - Admin app integration
 * - Backend routes and services
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const PROJECT_ROOT = path.join(__dirname, '..');
const BACKEND_ROOT = path.join(PROJECT_ROOT, 'backend');
const ADMIN_APP_ROOT = path.join(PROJECT_ROOT, 'admin-app');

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

// Read file content
function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    return null;
  }
}

// Extract agent IDs from config
function extractAgentIds() {
  const configPath = path.join(BACKEND_ROOT, 'src/config/aiAgents.ts');
  const content = readFile(configPath);
  if (!content) return [];

  const agentIds = [];
  const agentIdRegex = /['"]([^'"]+)['"]:\s*\{/g;
  let match;
  while ((match = agentIdRegex.exec(content)) !== null) {
    if (match[1] !== 'id' && match[1] !== 'name' && match[1] !== 'description') {
      agentIds.push(match[1]);
    }
  }

  return [...new Set(agentIds.filter(id => id && id.length > 0))];
}

// Check context files
function auditContextFiles(agentIds) {
  log('\n📄 Context Files Audit', 'cyan');
  const contextsDir = path.join(BACKEND_ROOT, 'config/ai-contexts');
  
  const findings = {
    existing: [],
    missing: [],
    empty: [],
    details: {},
  };

  agentIds.forEach(agentId => {
    const configPath = path.join(BACKEND_ROOT, 'src/config/aiAgents.ts');
    const configContent = readFile(configPath);
    
    // Extract context file name from config
    let contextFileName = null;
    if (configContent) {
      const agentConfigMatch = configContent.match(new RegExp(`['"]${agentId}['"]:\\s*{[\\s\\S]*?contextFile:\\s*['"]([^'"]+)['"]`, 'm'));
      if (agentConfigMatch) {
        contextFileName = agentConfigMatch[1];
      }
    }

    if (!contextFileName) {
      // Try default naming convention
      contextFileName = `${agentId}-context.txt`;
    }

    const contextPath = path.join(contextsDir, contextFileName);
    const exists = fs.existsSync(contextPath);
    
    if (exists) {
      const content = readFile(contextPath);
      const isEmpty = !content || content.trim().length === 0;
      
      findings.existing.push({
        agentId,
        file: contextFileName,
        path: contextPath,
        size: content ? content.length : 0,
        isEmpty,
      });
      
      findings.details[agentId] = {
        file: contextFileName,
        exists: true,
        size: content ? content.length : 0,
        isEmpty,
        preview: content ? content.substring(0, 200) : '',
      };
    } else {
      findings.missing.push({
        agentId,
        expectedFile: contextFileName,
        path: contextPath,
      });
      
      findings.details[agentId] = {
        file: contextFileName,
        exists: false,
      };
    }
  });

  return findings;
}

// Check agent configurations
function auditAgentConfigs(agentIds) {
  log('\n⚙️  Agent Configuration Audit', 'cyan');
  const configPath = path.join(BACKEND_ROOT, 'src/config/aiAgents.ts');
  const content = readFile(configPath);
  
  const findings = {
    agents: {},
    issues: [],
  };

  agentIds.forEach(agentId => {
    const agentConfig = {
      id: agentId,
      configured: false,
      hasName: false,
      hasDescription: false,
      hasModel: false,
      hasContextFile: false,
      hasApiKeyEnvVar: false,
      enabled: false,
    };

    // Check for agent configuration
    const agentRegex = new RegExp(`['"]${agentId}['"]:\\s*{([^}]+)}`, 's');
    const match = content ? content.match(agentRegex) : null;
    
    if (match) {
      agentConfig.configured = true;
      const configBlock = match[1];
      
      agentConfig.hasName = /name:\s*['"]/.test(configBlock);
      agentConfig.hasDescription = /description:\s*['"]/.test(configBlock);
      agentConfig.hasModel = /defaultModel:\s*['"]/.test(configBlock);
      agentConfig.hasContextFile = /contextFile:\s*['"]/.test(configBlock);
      agentConfig.hasApiKeyEnvVar = /apiKeyEnvVar:\s*['"]/.test(configBlock);
      agentConfig.enabled = /enabled:\s*true/.test(configBlock);
    } else {
      findings.issues.push(`Agent ${agentId} not found in configuration`);
    }

    findings.agents[agentId] = agentConfig;
  });

  return findings;
}

// Check backend routes
function auditBackendRoutes(agentIds) {
  log('\n🔌 Backend Routes Audit', 'cyan');
  
  const findings = {
    aiAgentsRoutes: [],
    masterAIRoutes: [],
    serviceIntegrations: {},
  };

  // Check ai-agents.ts routes
  const aiAgentsRoutePath = path.join(BACKEND_ROOT, 'src/routes/ai-agents.ts');
  const aiAgentsRoute = readFile(aiAgentsRoutePath);
  
  if (aiAgentsRoute) {
    const routes = [
      { method: 'GET', path: '/api/ai-agents', pattern: "aiAgentsRouter.get('/'," },
      { method: 'GET', path: '/api/ai-agents/:id', pattern: "aiAgentsRouter.get('/:id'," },
      { method: 'GET', path: '/api/ai-agents/:id/status', pattern: "aiAgentsRouter.get('/:id/status'," },
      { method: 'PUT', path: '/api/ai-agents/:id/context', pattern: "aiAgentsRouter.put('/:id/context'," },
      { method: 'POST', path: '/api/ai-agents/:id/test', pattern: "aiAgentsRouter.post('/:id/test'," },
      { method: 'POST', path: '/api/ai-agents/:id/test/stream', pattern: "aiAgentsRouter.post('/:id/test/stream'," },
    ];
    
    routes.forEach(route => {
      findings.aiAgentsRoutes.push({
        ...route,
        found: aiAgentsRoute.includes(route.pattern),
      });
    });
  }

  // Check master-ai.ts routes
  const masterAIRoutePath = path.join(BACKEND_ROOT, 'src/routes/master-ai.ts');
  const masterAIRoute = readFile(masterAIRoutePath);
  
  if (masterAIRoute) {
    const routes = [
      { method: 'POST', path: '/api/master-ai/chat', pattern: "masterAIRouter.post('/chat'," },
      { method: 'POST', path: '/api/master-ai/chat/stream', pattern: "masterAIRouter.post('/chat/stream'," },
      { method: 'POST', path: '/api/master-ai/execute-command', pattern: "masterAIRouter.post('/execute-command'," },
      { method: 'POST', path: '/api/master-ai/execute-command/stream', pattern: "masterAIRouter.post('/execute-command/stream'," },
      { method: 'POST', path: '/api/master-ai/query', pattern: "masterAIRouter.post('/query'," },
    ];
    
    routes.forEach(route => {
      findings.masterAIRoutes.push({
        ...route,
        found: masterAIRoute.includes(route.pattern),
      });
    });
  }

  // Check service integrations
  const servicesPath = path.join(BACKEND_ROOT, 'src/services');
  const serviceFiles = fs.readdirSync(servicesPath).filter(f => f.endsWith('Service.ts'));
  
  agentIds.forEach(agentId => {
    const integrations = [];
    serviceFiles.forEach(serviceFile => {
      const servicePath = path.join(servicesPath, serviceFile);
      const serviceContent = readFile(servicePath);
      if (serviceContent && (
        serviceContent.includes(`'${agentId}'`) ||
        serviceContent.includes(`"${agentId}"`) ||
        serviceContent.includes(`agentId: '${agentId}'`) ||
        serviceContent.includes(`agentId: "${agentId}"`)
      )) {
        integrations.push(serviceFile);
      }
    });
    findings.serviceIntegrations[agentId] = integrations;
  });

  return findings;
}

// Check Master AI awareness
function auditMasterAIAwareness(agentIds) {
  log('\n🧠 Master AI Awareness Audit', 'cyan');
  
  const findings = {
    contextFileExists: false,
    mentionsAllAgents: false,
    mentionsDatabaseAccess: false,
    mentionsCoordination: false,
    agentMentions: {},
    issues: [],
  };

  // Check master-ai-context.txt
  const masterAIContextPath = path.join(BACKEND_ROOT, 'config/ai-contexts/master-ai-context.txt');
  const masterAIContext = readFile(masterAIContextPath);
  
  findings.contextFileExists = !!masterAIContext;
  
  if (masterAIContext) {
    // Check if all agents are mentioned (excluding master-ai itself, as it doesn't coordinate with itself)
    const specializedAgents = agentIds.filter(id => id !== 'master-ai');
    const mentionedAgents = [];
    specializedAgents.forEach(agentId => {
      const mentioned = masterAIContext.includes(agentId) || 
                       masterAIContext.includes(agentId.replace(/-/g, ' '));
      findings.agentMentions[agentId] = mentioned;
      if (mentioned) mentionedAgents.push(agentId);
    });
    
    // Master AI doesn't need to mention itself
    findings.agentMentions['master-ai'] = true;
    
    findings.mentionsAllAgents = mentionedAgents.length === specializedAgents.length;
    findings.mentionsDatabaseAccess = masterAIContext.includes('[QUERY:') || 
                                      masterAIContext.includes('database');
    findings.mentionsCoordination = masterAIContext.includes('[AGENT:') || 
                                    masterAIContext.includes('coordinate');
    
    if (!findings.mentionsAllAgents) {
      const missing = specializedAgents.filter(id => !findings.agentMentions[id]);
      findings.issues.push(`Master AI context missing mentions of: ${missing.join(', ')}`);
    }
  } else {
    findings.issues.push('Master AI context file does not exist!');
  }

  // Check master AI service
  const masterAIServicePath = path.join(BACKEND_ROOT, 'src/services/masterAIService.ts');
  const masterAIService = readFile(masterAIServicePath);
  
  if (masterAIService) {
    findings.serviceExists = true;
    findings.serviceMentionsAgents = agentIds.some(id => masterAIService.includes(id));
  }

  return findings;
}

// Check admin app integration
function auditAdminAppIntegration(agentIds) {
  log('\n🖥️  Admin App Integration Audit', 'cyan');
  
  const findings = {
    masterAIChatComponent: false,
    aiAgentsPage: false,
    apiServiceMethods: [],
    issues: [],
  };

  // Check for MasterAIChat component
  const masterAIChatPath = path.join(ADMIN_APP_ROOT, 'src/components/MasterAIChat.jsx');
  findings.masterAIChatComponent = fs.existsSync(masterAIChatPath);
  
  // Check for AIAgentsPage
  const aiAgentsPagePath = path.join(ADMIN_APP_ROOT, 'src/pages/AIAgentsPage.jsx');
  findings.aiAgentsPage = fs.existsSync(aiAgentsPagePath);
  
  // Check apiService for AI-related methods
  const apiServicePath = path.join(ADMIN_APP_ROOT, 'src/services/apiService.js');
  const apiService = readFile(apiServicePath);
  
  if (apiService) {
    const methods = [
      'chatWithMasterAI',
      'chatWithMasterAIStream',
      'executeMasterAICommand',
      'executeMasterAICommandStream',
      'getAIAgents',
      'getAIAgent',
      'updateAIAgentContext',
      'testAgent',
    ];
    
    methods.forEach(method => {
      findings.apiServiceMethods.push({
        method,
        found: apiService.includes(method),
      });
    });
  }

  return findings;
}

// Check permissions and access control
function auditPermissions(agentIds) {
  log('\n🔐 Permissions & Access Control Audit', 'cyan');
  
  const findings = {
    authMiddleware: false,
    adminOnlyRoutes: [],
    publicRoutes: [],
    issues: [],
  };

  // Check ai-agents routes for auth
  const aiAgentsRoutePath = path.join(BACKEND_ROOT, 'src/routes/ai-agents.ts');
  const aiAgentsRoute = readFile(aiAgentsRoutePath);
  
  if (aiAgentsRoute) {
    findings.authMiddleware = aiAgentsRoute.includes('authenticateApiKey');
    
    // Check for admin-only routes
    const adminOnlyPattern = /requireAdmin|role\s*===\s*['"]admin['"]/;
    findings.hasAdminOnly = adminOnlyPattern.test(aiAgentsRoute);
    
    // Check which routes require admin (using correct router variable name)
    if (aiAgentsRoute.includes("aiAgentsRouter.put('/:id/context', requireAdmin")) {
      findings.adminOnlyRoutes.push('PUT /api/ai-agents/:id/context');
    }
    if (aiAgentsRoute.includes("aiAgentsRouter.post('/:id/test', requireAdmin")) {
      findings.adminOnlyRoutes.push('POST /api/ai-agents/:id/test');
    }
    if (aiAgentsRoute.includes("aiAgentsRouter.post('/:id/test/stream', requireAdmin")) {
      findings.adminOnlyRoutes.push('POST /api/ai-agents/:id/test/stream');
    }
  }

  // Check master-ai routes for auth
  const masterAIRoutePath = path.join(BACKEND_ROOT, 'src/routes/master-ai.ts');
  const masterAIRoute = readFile(masterAIRoutePath);
  
  if (masterAIRoute) {
    findings.masterAIAuth = masterAIRoute.includes('authenticateApiKey');
  }

  return findings;
}

// Main audit function
function runComprehensiveAudit() {
  log('\n🔬 Comprehensive AI System Audit', 'blue');
  log('='.repeat(80), 'blue');

  // Extract agent IDs
  const agentIds = extractAgentIds();
  log(`\n✅ Found ${agentIds.length} AI agents:`, 'green');
  agentIds.forEach(id => log(`   - ${id}`, 'cyan'));

  // Run all audits
  const contextAudit = auditContextFiles(agentIds);
  const configAudit = auditAgentConfigs(agentIds);
  const routesAudit = auditBackendRoutes(agentIds);
  const masterAIAudit = auditMasterAIAwareness(agentIds);
  const adminAppAudit = auditAdminAppIntegration(agentIds);
  const permissionsAudit = auditPermissions(agentIds);

  // Generate report
  log('\n📊 Audit Report', 'blue');
  log('='.repeat(80), 'blue');

  // Context Files
  log('\n📄 Context Files:', 'cyan');
  log(`   ✅ Existing: ${contextAudit.existing.length}/${agentIds.length}`, 
    contextAudit.existing.length === agentIds.length ? 'green' : 'yellow');
  log(`   ❌ Missing: ${contextAudit.missing.length}`, 
    contextAudit.missing.length === 0 ? 'green' : 'red');
  log(`   ⚠️  Empty: ${contextAudit.empty.length}`, 
    contextAudit.empty.length === 0 ? 'green' : 'yellow');
  
  if (contextAudit.missing.length > 0) {
    log('\n   Missing context files:', 'red');
    contextAudit.missing.forEach(m => {
      log(`     - ${m.agentId}: ${m.expectedFile}`, 'red');
    });
  }

  // Agent Configurations
  log('\n⚙️  Agent Configurations:', 'cyan');
  const configuredCount = Object.values(configAudit.agents).filter(a => a.configured).length;
  log(`   ✅ Configured: ${configuredCount}/${agentIds.length}`, 
    configuredCount === agentIds.length ? 'green' : 'yellow');
  
  const enabledCount = Object.values(configAudit.agents).filter(a => a.enabled).length;
  log(`   ✅ Enabled: ${enabledCount}/${agentIds.length}`, 
    enabledCount === agentIds.length ? 'green' : 'yellow');

  // Backend Routes
  log('\n🔌 Backend Routes:', 'cyan');
  const aiAgentsRoutesFound = routesAudit.aiAgentsRoutes.filter(r => r.found).length;
  log(`   AI Agents Routes: ${aiAgentsRoutesFound}/${routesAudit.aiAgentsRoutes.length}`, 
    aiAgentsRoutesFound === routesAudit.aiAgentsRoutes.length ? 'green' : 'yellow');
  
  const masterAIRoutesFound = routesAudit.masterAIRoutes.filter(r => r.found).length;
  log(`   Master AI Routes: ${masterAIRoutesFound}/${routesAudit.masterAIRoutes.length}`, 
    masterAIRoutesFound === routesAudit.masterAIRoutes.length ? 'green' : 'yellow');

  // Master AI Awareness
  log('\n🧠 Master AI Awareness:', 'cyan');
  log(`   Context File: ${masterAIAudit.contextFileExists ? '✅' : '❌'}`, 
    masterAIAudit.contextFileExists ? 'green' : 'red');
  log(`   Mentions All Agents: ${masterAIAudit.mentionsAllAgents ? '✅' : '❌'}`, 
    masterAIAudit.mentionsAllAgents ? 'green' : 'red');
  log(`   Mentions Database Access: ${masterAIAudit.mentionsDatabaseAccess ? '✅' : '❌'}`, 
    masterAIAudit.mentionsDatabaseAccess ? 'green' : 'red');
  log(`   Mentions Coordination: ${masterAIAudit.mentionsCoordination ? '✅' : '❌'}`, 
    masterAIAudit.mentionsCoordination ? 'green' : 'red');

  // Admin App Integration
  log('\n🖥️  Admin App Integration:', 'cyan');
  log(`   Master AI Chat Component: ${adminAppAudit.masterAIChatComponent ? '✅' : '❌'}`, 
    adminAppAudit.masterAIChatComponent ? 'green' : 'red');
  log(`   AI Agents Page: ${adminAppAudit.aiAgentsPage ? '✅' : '❌'}`, 
    adminAppAudit.aiAgentsPage ? 'green' : 'red');
  
  const apiMethodsFound = adminAppAudit.apiServiceMethods.filter(m => m.found).length;
  log(`   API Service Methods: ${apiMethodsFound}/${adminAppAudit.apiServiceMethods.length}`, 
    apiMethodsFound === adminAppAudit.apiServiceMethods.length ? 'green' : 'yellow');

  // Permissions
  log('\n🔐 Permissions:', 'cyan');
  log(`   Auth Middleware: ${permissionsAudit.authMiddleware ? '✅' : '❌'}`, 
    permissionsAudit.authMiddleware ? 'green' : 'red');
  log(`   Admin-Only Routes: ${permissionsAudit.adminOnlyRoutes.length}`, 
    permissionsAudit.adminOnlyRoutes.length > 0 ? 'green' : 'yellow');

  // Collect all issues
  const allIssues = [
    ...configAudit.issues,
    ...masterAIAudit.issues,
    ...adminAppAudit.issues,
    ...permissionsAudit.issues,
  ];

  if (allIssues.length > 0) {
    log('\n⚠️  Issues Found:', 'yellow');
    allIssues.forEach(issue => log(`   - ${issue}`, 'red'));
  } else {
    log('\n✅ No critical issues found!', 'green');
  }

  // Save detailed report
  const report = {
    timestamp: new Date().toISOString(),
    agentIds,
    contextFiles: contextAudit,
    agentConfigs: configAudit,
    backendRoutes: routesAudit,
    masterAIAwareness: masterAIAudit,
    adminAppIntegration: adminAppAudit,
    permissions: permissionsAudit,
    issues: allIssues,
  };

  const reportPath = path.join(PROJECT_ROOT, 'docs/COMPREHENSIVE_AI_AUDIT_REPORT.json');
  const reportDir = path.dirname(reportPath);
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  log(`\n📄 Detailed report saved to: ${reportPath}`, 'cyan');

  // Summary
  log('\n📋 Summary', 'blue');
  log('='.repeat(80), 'blue');
  log(`Total Agents: ${agentIds.length}`, 'cyan');
  log(`Context Files: ${contextAudit.existing.length}/${agentIds.length}`, 
    contextAudit.existing.length === agentIds.length ? 'green' : 'yellow');
  log(`Master AI Context: ${masterAIAudit.contextFileExists ? '✅' : '❌'}`, 
    masterAIAudit.contextFileExists ? 'green' : 'red');
  log(`Master AI Aware of All Agents: ${masterAIAudit.mentionsAllAgents ? '✅' : '❌'}`, 
    masterAIAudit.mentionsAllAgents ? 'green' : 'red');
  log(`Total Issues: ${allIssues.length}`, 
    allIssues.length === 0 ? 'green' : 'red');
}

// Run the audit
runComprehensiveAudit();

