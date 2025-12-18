#!/usr/bin/env node

/**
 * Comprehensive Mobile App Audit
 * 
 * Audits:
 * - Project structure and organization
 * - Dependencies and configuration
 * - API integration
 * - Navigation structure
 * - Services and components
 * - TypeScript configuration
 * - Authentication and security
 * - Error handling
 * - Data persistence
 * - Backend integration
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..');
const MOBILE_ROOT = path.join(PROJECT_ROOT, 'mobile');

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
  structure: {},
  dependencies: {},
  configuration: {},
  navigation: {},
  services: {},
  components: {},
  api: {},
  authentication: {},
  types: {},
  issues: [],
  warnings: [],
};

// Helper functions
function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

function findFiles(dir, pattern, maxDepth = 10, currentDepth = 0) {
  if (currentDepth > maxDepth) return [];
  const files = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        files.push(...findFiles(fullPath, pattern, maxDepth, currentDepth + 1));
      } else if (entry.isFile() && pattern.test(entry.name)) {
        files.push(fullPath);
      }
    }
  } catch {
    // Directory doesn't exist or can't be accessed
  }
  return files;
}

// 1. Audit Project Structure
function auditStructure() {
  log('\n📁 Project Structure Audit', 'cyan');
  
  const requiredDirs = [
    'src',
    'src/screens',
    'src/components',
    'src/services',
    'src/config',
    'src/context',
    'src/types',
  ];

  const requiredFiles = [
    'App.tsx',
    'package.json',
    'tsconfig.json',
    'app.json',
    'index.ts',
  ];

  results.structure.directories = {};
  results.structure.files = {};

  requiredDirs.forEach(dir => {
    const dirPath = path.join(MOBILE_ROOT, dir);
    const exists = fs.existsSync(dirPath);
    results.structure.directories[dir] = exists;
    log(`   ${exists ? '✅' : '❌'} ${dir}`, exists ? 'green' : 'red');
    if (!exists) {
      results.issues.push(`Required directory missing: ${dir}`);
    }
  });

  requiredFiles.forEach(file => {
    const filePath = path.join(MOBILE_ROOT, file);
    const exists = fs.existsSync(filePath);
    results.structure.files[file] = exists;
    log(`   ${exists ? '✅' : '❌'} ${file}`, exists ? 'green' : 'red');
    if (!exists) {
      results.issues.push(`Required file missing: ${file}`);
    }
  });

  // Count files in each directory
  const screens = findFiles(path.join(MOBILE_ROOT, 'src/screens'), /\.tsx?$/);
  const components = findFiles(path.join(MOBILE_ROOT, 'src/components'), /\.tsx?$/);
  const services = findFiles(path.join(MOBILE_ROOT, 'src/services'), /\.ts$/);
  
  results.structure.counts = {
    screens: screens.length,
    components: components.length,
    services: services.length,
  };

  log(`   Screens: ${screens.length}`, 'cyan');
  log(`   Components: ${components.length}`, 'cyan');
  log(`   Services: ${services.length}`, 'cyan');
}

// 2. Audit Dependencies
function auditDependencies() {
  log('\n📦 Dependencies Audit', 'cyan');
  
  const packageJsonPath = path.join(MOBILE_ROOT, 'package.json');
  const packageJson = readFile(packageJsonPath);
  
  if (!packageJson) {
    results.issues.push('package.json not found');
    return;
  }

  try {
    const pkg = JSON.parse(packageJson);
    results.dependencies.packageJson = true;
    
    // Check required dependencies
    const requiredDeps = [
      'react',
      'react-native',
      'expo',
      '@react-navigation/native',
      '@react-navigation/native-stack',
      'axios',
      '@react-native-async-storage/async-storage',
      'expo-secure-store',
    ];

    const optionalDeps = [
      '@react-native-voice/voice',
      'expo-image-picker',
      'expo-document-picker',
      'expo-notifications',
      'expo-web-browser',
    ];

    results.dependencies.required = {};
    results.dependencies.optional = {};

    requiredDeps.forEach(dep => {
      const installed = !!(pkg.dependencies && pkg.dependencies[dep]);
      results.dependencies.required[dep] = installed;
      log(`   ${installed ? '✅' : '❌'} ${dep}`, installed ? 'green' : 'red');
      if (!installed) {
        results.issues.push(`Required dependency missing: ${dep}`);
      }
    });

    optionalDeps.forEach(dep => {
      const installed = !!(pkg.dependencies && pkg.dependencies[dep]);
      results.dependencies.optional[dep] = installed;
      if (installed) {
        log(`   ✅ ${dep}`, 'green');
      }
    });

    results.dependencies.total = Object.keys(pkg.dependencies || {}).length;
    log(`   Total Dependencies: ${results.dependencies.total}`, 'cyan');

  } catch (error) {
    results.issues.push(`Error parsing package.json: ${error.message}`);
  }
}

// 3. Audit Configuration
function auditConfiguration() {
  log('\n⚙️  Configuration Audit', 'cyan');
  
  // Check tsconfig.json
  const tsconfigPath = path.join(MOBILE_ROOT, 'tsconfig.json');
  const tsconfig = readFile(tsconfigPath);
  if (tsconfig) {
    try {
      const config = JSON.parse(tsconfig);
      results.configuration.tsconfig = {
        exists: true,
        hasCompilerOptions: !!config.compilerOptions,
        strict: config.compilerOptions?.strict || false,
      };
      log(`   ✅ tsconfig.json: Valid`, 'green');
      if (!config.compilerOptions?.strict) {
        results.warnings.push('TypeScript strict mode is not enabled');
      }
    } catch {
      results.configuration.tsconfig = { exists: true, valid: false };
      log(`   ❌ tsconfig.json: Invalid JSON`, 'red');
    }
  } else {
    results.configuration.tsconfig = { exists: false };
    log(`   ❌ tsconfig.json: Not found`, 'red');
    results.issues.push('tsconfig.json not found');
  }

  // Check app.json
  const appJsonPath = path.join(MOBILE_ROOT, 'app.json');
  const appJson = readFile(appJsonPath);
  if (appJson) {
    try {
      const config = JSON.parse(appJson);
      results.configuration.appJson = {
        exists: true,
        hasName: !!config.expo?.name,
        hasSlug: !!config.expo?.slug,
        hasVersion: !!config.expo?.version,
      };
      log(`   ✅ app.json: Valid`, 'green');
    } catch {
      results.configuration.appJson = { exists: true, valid: false };
      log(`   ❌ app.json: Invalid JSON`, 'red');
    }
  } else {
    results.configuration.appJson = { exists: false };
    log(`   ❌ app.json: Not found`, 'red');
    results.issues.push('app.json not found');
  }

  // Check API configuration
  const apiConfigPath = path.join(MOBILE_ROOT, 'src/config/api.ts');
  const apiConfig = readFile(apiConfigPath);
  if (apiConfig) {
    results.configuration.apiConfig = {
      exists: true,
      hasBaseUrl: apiConfig.includes('API_BASE_URL') || apiConfig.includes('baseURL'),
      hasApiClient: apiConfig.includes('apiClient') || apiConfig.includes('axios'),
    };
    log(`   ✅ API Config: Present`, 'green');
    if (!results.configuration.apiConfig.hasBaseUrl) {
      results.warnings.push('API configuration may be missing base URL');
    }
  } else {
    results.configuration.apiConfig = { exists: false };
    log(`   ❌ API Config: Not found`, 'red');
    results.issues.push('API configuration file not found');
  }
}

// 4. Audit Navigation
function auditNavigation() {
  log('\n🧭 Navigation Audit', 'cyan');
  
  const appTsxPath = path.join(MOBILE_ROOT, 'App.tsx');
  const appTsx = readFile(appTsxPath);
  
  if (!appTsx) {
    results.issues.push('App.tsx not found');
    return;
  }

  results.navigation.appTsx = true;

  // Check navigation setup
  const hasNavigationContainer = appTsx.includes('NavigationContainer');
  const hasStackNavigator = appTsx.includes('createNativeStackNavigator') || appTsx.includes('Stack.Navigator');
  const hasTabNavigator = appTsx.includes('createBottomTabNavigator') || appTsx.includes('Tab.Navigator');
  const hasAuthCheck = appTsx.includes('isAuthenticated') || appTsx.includes('useAuth');

  results.navigation.setup = {
    navigationContainer: hasNavigationContainer,
    stackNavigator: hasStackNavigator,
    tabNavigator: hasTabNavigator,
    authCheck: hasAuthCheck,
  };

  log(`   NavigationContainer: ${hasNavigationContainer ? '✅' : '❌'}`, hasNavigationContainer ? 'green' : 'red');
  log(`   Stack Navigator: ${hasStackNavigator ? '✅' : '❌'}`, hasStackNavigator ? 'green' : 'red');
  log(`   Tab Navigator: ${hasTabNavigator ? '✅' : '❌'}`, hasTabNavigator ? 'green' : 'red');
  log(`   Auth Check: ${hasAuthCheck ? '✅' : '❌'}`, hasAuthCheck ? 'green' : 'red');

  // Extract screen routes
  const screenMatches = appTsx.matchAll(/name=["']([^"']+)["']/g);
  const screens = [];
  for (const match of screenMatches) {
    screens.push(match[1]);
  }
  results.navigation.screens = [...new Set(screens)];
  log(`   Registered Screens: ${results.navigation.screens.length}`, 'cyan');

  // Check navigation types
  const navTypesPath = path.join(MOBILE_ROOT, 'src/types/navigation.ts');
  const navTypes = readFile(navTypesPath);
  if (navTypes) {
    results.navigation.types = {
      exists: true,
      hasRootStack: navTypes.includes('RootStackParamList'),
    };
    log(`   Navigation Types: ✅ Present`, 'green');
  } else {
    results.navigation.types = { exists: false };
    log(`   Navigation Types: ⚠️  Not found`, 'yellow');
    results.warnings.push('Navigation types file not found');
  }
}

// 5. Audit Services
function auditServices() {
  log('\n🔧 Services Audit', 'cyan');
  
  const servicesDir = path.join(MOBILE_ROOT, 'src/services');
  const serviceFiles = findFiles(servicesDir, /\.ts$/);
  
  results.services.files = serviceFiles.map(f => path.relative(MOBILE_ROOT, f));
  results.services.count = serviceFiles.length;

  log(`   Service Files: ${serviceFiles.length}`, 'cyan');

  // Check for key services
  const keyServices = [
    'api.ts',
    'customerService.ts',
    'jobService.ts',
    'invoiceService.ts',
    'quoteService.ts',
    'authService.ts',
    'localStorageService.ts',
    'syncService.ts',
  ];

  results.services.keyServices = {};
  keyServices.forEach(service => {
    const exists = serviceFiles.some(f => f.endsWith(service));
    results.services.keyServices[service] = exists;
    if (exists) {
      log(`   ✅ ${service}`, 'green');
    } else {
      log(`   ⚠️  ${service}`, 'yellow');
    }
  });

  // Check API integration in services
  let servicesWithApi = 0;
  serviceFiles.forEach(file => {
    const content = readFile(file);
    if (content && (content.includes('apiClient') || content.includes('axios') || content.includes('fetch'))) {
      servicesWithApi++;
    }
  });
  results.services.withApiIntegration = servicesWithApi;
  log(`   Services with API Integration: ${servicesWithApi}/${serviceFiles.length}`, 
    servicesWithApi === serviceFiles.length ? 'green' : 'yellow');
}

// 6. Audit Components
function auditComponents() {
  log('\n🧩 Components Audit', 'cyan');
  
  const componentsDir = path.join(MOBILE_ROOT, 'src/components');
  const componentFiles = findFiles(componentsDir, /\.tsx?$/);
  
  results.components.files = componentFiles.map(f => path.relative(MOBILE_ROOT, f));
  results.components.count = componentFiles.length;

  log(`   Component Files: ${componentFiles.length}`, 'cyan');

  // Check for key components
  const keyComponents = [
    'MasterAIChat',
    'LoadingSpinner',
    'GlassCard',
    'PhotoUploadWithAnalysis',
    'VoiceRecording',
    'JobInterpretationAI',
  ];

  results.components.keyComponents = {};
  keyComponents.forEach(component => {
    const exists = componentFiles.some(f => f.includes(component));
    results.components.keyComponents[component] = exists;
    if (exists) {
      log(`   ✅ ${component}`, 'green');
    } else {
      log(`   ⚠️  ${component}`, 'yellow');
    }
  });
}

// 7. Audit Screens
function auditScreens() {
  log('\n📱 Screens Audit', 'cyan');
  
  const screensDir = path.join(MOBILE_ROOT, 'src/screens');
  const screenFiles = findFiles(screensDir, /Screen\.tsx$/);
  
  results.screens = {
    files: screenFiles.map(f => path.basename(f)),
    count: screenFiles.length,
  };

  log(`   Screen Files: ${screenFiles.length}`, 'cyan');

  // Check for key screens
  const keyScreens = [
    'LoginScreen',
    'HomeScreen',
    'JobsScreen',
    'JobDetailScreen',
    'CustomersScreen',
    'CustomerDetailScreen',
    'QuotesScreen',
    'QuoteDetailScreen',
    'InvoicesScreen',
    'InvoiceDetailScreen',
    'PartsScreen',
    'ScheduleScreen',
  ];

  results.screens.keyScreens = {};
  keyScreens.forEach(screen => {
    const exists = screenFiles.some(f => f.includes(screen));
    results.screens.keyScreens[screen] = exists;
    if (exists) {
      log(`   ✅ ${screen}`, 'green');
    } else {
      log(`   ⚠️  ${screen}`, 'yellow');
    }
  });
}

// 8. Audit API Integration
function auditAPI() {
  log('\n🔌 API Integration Audit', 'cyan');
  
  const apiConfigPath = path.join(MOBILE_ROOT, 'src/config/api.ts');
  const apiConfig = readFile(apiConfigPath);
  
  if (!apiConfig) {
    results.issues.push('API configuration file not found');
    return;
  }

  results.api.configExists = true;

  // Check for API client setup
  const hasApiClient = apiConfig.includes('apiClient') || apiConfig.includes('axios.create');
  const hasBaseUrl = apiConfig.includes('baseURL') || apiConfig.includes('API_BASE_URL');
  const hasAuthHeader = apiConfig.includes('Authorization') || apiConfig.includes('Bearer');
  const hasInterceptors = apiConfig.includes('interceptors');

  results.api.setup = {
    apiClient: hasApiClient,
    baseUrl: hasBaseUrl,
    authHeader: hasAuthHeader,
    interceptors: hasInterceptors,
  };

  log(`   API Client: ${hasApiClient ? '✅' : '❌'}`, hasApiClient ? 'green' : 'red');
  log(`   Base URL: ${hasBaseUrl ? '✅' : '❌'}`, hasBaseUrl ? 'green' : 'red');
  log(`   Auth Header: ${hasAuthHeader ? '✅' : '❌'}`, hasAuthHeader ? 'green' : 'red');
  log(`   Interceptors: ${hasInterceptors ? '✅' : '⚠️'}`, hasInterceptors ? 'green' : 'yellow');

  // Check service files for API usage
  const servicesDir = path.join(MOBILE_ROOT, 'src/services');
  const serviceFiles = findFiles(servicesDir, /\.ts$/);
  let servicesUsingApi = 0;
  let servicesWithErrorHandling = 0;

  serviceFiles.forEach(file => {
    const content = readFile(file);
    if (content) {
      if (content.includes('apiClient') || content.includes('axios') || content.includes('fetch')) {
        servicesUsingApi++;
      }
      if (content.includes('try') && content.includes('catch')) {
        servicesWithErrorHandling++;
      }
    }
  });

  results.api.servicesUsingApi = servicesUsingApi;
  results.api.servicesWithErrorHandling = servicesWithErrorHandling;
  log(`   Services Using API: ${servicesUsingApi}/${serviceFiles.length}`, 
    servicesUsingApi === serviceFiles.length ? 'green' : 'yellow');
  log(`   Services with Error Handling: ${servicesWithErrorHandling}/${serviceFiles.length}`, 
    servicesWithErrorHandling === serviceFiles.length ? 'green' : 'yellow');
}

// 9. Audit Authentication
function auditAuthentication() {
  log('\n🔐 Authentication Audit', 'cyan');
  
  const authContextPath = path.join(MOBILE_ROOT, 'src/context/AuthContext.tsx');
  const authContext = readFile(authContextPath);
  
  if (!authContext) {
    results.issues.push('AuthContext not found');
    return;
  }

  results.authentication.contextExists = true;

  // Check auth features
  const hasApiKeyStorage = authContext.includes('SecureStore') || authContext.includes('AsyncStorage');
  const hasLogin = authContext.includes('login') || authContext.includes('signIn');
  const hasLogout = authContext.includes('logout') || authContext.includes('signOut');
  const hasAuthState = authContext.includes('isAuthenticated') || authContext.includes('authenticated');
  const hasUserData = authContext.includes('user') || authContext.includes('userData');
  const hasRoleCheck = authContext.includes('role') || authContext.includes('isAdmin');

  results.authentication.features = {
    apiKeyStorage: hasApiKeyStorage,
    login: hasLogin,
    logout: hasLogout,
    authState: hasAuthState,
    userData: hasUserData,
    roleCheck: hasRoleCheck,
  };

  log(`   API Key Storage: ${hasApiKeyStorage ? '✅' : '❌'}`, hasApiKeyStorage ? 'green' : 'red');
  log(`   Login Function: ${hasLogin ? '✅' : '❌'}`, hasLogin ? 'green' : 'red');
  log(`   Logout Function: ${hasLogout ? '✅' : '❌'}`, hasLogout ? 'green' : 'red');
  log(`   Auth State: ${hasAuthState ? '✅' : '❌'}`, hasAuthState ? 'green' : 'red');
  log(`   User Data: ${hasUserData ? '✅' : '❌'}`, hasUserData ? 'green' : 'red');
  log(`   Role Check: ${hasRoleCheck ? '✅' : '⚠️'}`, hasRoleCheck ? 'green' : 'yellow');

  // Check LoginScreen
  const loginScreenPath = path.join(MOBILE_ROOT, 'src/screens/LoginScreen.tsx');
  const loginScreen = readFile(loginScreenPath);
  if (loginScreen) {
    results.authentication.loginScreen = {
      exists: true,
      hasApiKeyInput: loginScreen.includes('TextInput') || loginScreen.includes('input'),
      hasSubmit: loginScreen.includes('onPress') || loginScreen.includes('onSubmit'),
    };
    log(`   Login Screen: ✅ Present`, 'green');
  } else {
    results.authentication.loginScreen = { exists: false };
    log(`   Login Screen: ❌ Not found`, 'red');
    results.issues.push('LoginScreen not found');
  }
}

// 10. Audit TypeScript Types
function auditTypes() {
  log('\n📝 TypeScript Types Audit', 'cyan');
  
  const typesDir = path.join(MOBILE_ROOT, 'src/types');
  const typeFiles = findFiles(typesDir, /\.ts$/);
  
  results.types.files = typeFiles.map(f => path.relative(MOBILE_ROOT, f));
  results.types.count = typeFiles.length;

  log(`   Type Files: ${typeFiles.length}`, 'cyan');

  // Check for key type files
  const keyTypes = ['index.ts', 'navigation.ts'];
  keyTypes.forEach(typeFile => {
    const exists = typeFiles.some(f => f.endsWith(typeFile));
    if (exists) {
      log(`   ✅ ${typeFile}`, 'green');
    } else {
      log(`   ⚠️  ${typeFile}`, 'yellow');
    }
  });

  // Check navigation types
  const navTypesPath = path.join(MOBILE_ROOT, 'src/types/navigation.ts');
  const navTypes = readFile(navTypesPath);
  if (navTypes) {
    const hasRootStack = navTypes.includes('RootStackParamList');
    const hasTabParamList = navTypes.includes('TabParamList');
    results.types.navigation = {
      exists: true,
      rootStack: hasRootStack,
      tabParamList: hasTabParamList,
    };
    log(`   Navigation Types: ✅ Present`, 'green');
  }
}

// 11. Audit Data Persistence
function auditDataPersistence() {
  log('\n💾 Data Persistence Audit', 'cyan');
  
  const localStoragePath = path.join(MOBILE_ROOT, 'src/services/localStorageService.ts');
  const localStorage = readFile(localStoragePath);
  
  if (localStorage) {
    results.dataPersistence = {
      localStorageService: true,
      hasSave: localStorage.includes('save') || localStorage.includes('set'),
      hasLoad: localStorage.includes('load') || localStorage.includes('get'),
      hasRemove: localStorage.includes('remove') || localStorage.includes('delete'),
    };
    log(`   LocalStorage Service: ✅ Present`, 'green');
  } else {
    results.dataPersistence = { localStorageService: false };
    log(`   LocalStorage Service: ⚠️  Not found`, 'yellow');
    results.warnings.push('LocalStorage service not found');
  }

  // Check sync service
  const syncServicePath = path.join(MOBILE_ROOT, 'src/services/syncService.ts');
  const syncService = readFile(syncServicePath);
  if (syncService) {
    results.dataPersistence.syncService = true;
    log(`   Sync Service: ✅ Present`, 'green');
  } else {
    results.dataPersistence = results.dataPersistence || {};
    results.dataPersistence.syncService = false;
    log(`   Sync Service: ⚠️  Not found`, 'yellow');
  }
}

// 12. Audit Backend Integration
function auditBackendIntegration() {
  log('\n🔗 Backend Integration Audit', 'cyan');
  
  const apiConfigPath = path.join(MOBILE_ROOT, 'src/config/api.ts');
  const apiConfig = readFile(apiConfigPath);
  
  if (!apiConfig) {
    return;
  }

  // Check API base URL configuration
  const hasDevUrl = apiConfig.includes('192.168.4.100') || apiConfig.includes('localhost') || apiConfig.includes('__DEV__');
  const hasProdUrl = apiConfig.includes('https://') || apiConfig.includes('production');
  
  results.backendIntegration = {
    hasDevUrl,
    hasProdUrl,
    configured: hasDevUrl || hasProdUrl,
  };

  log(`   Dev URL Configured: ${hasDevUrl ? '✅' : '⚠️'}`, hasDevUrl ? 'green' : 'yellow');
  log(`   Prod URL Configured: ${hasProdUrl ? '✅' : '⚠️'}`, hasProdUrl ? 'green' : 'yellow');

  // Check if services match backend routes
  const servicesDir = path.join(MOBILE_ROOT, 'src/services');
  const serviceFiles = findFiles(servicesDir, /Service\.ts$/);
  
  const backendRoutes = [
    '/api/v1/jobs',
    '/api/v1/customers',
    '/api/v1/parts',
    '/api/v1/quotes',
    '/api/v1/invoices',
    '/api/v1/suppliers',
    '/api/v1/purchase-orders',
    '/api/master-ai',
    '/api/ai-agents',
  ];

  results.backendIntegration.serviceCoverage = {};
  backendRoutes.forEach(route => {
    const routeName = route.split('/').pop();
    const serviceFile = serviceFiles.find(f => f.toLowerCase().includes(routeName.toLowerCase()));
    results.backendIntegration.serviceCoverage[route] = !!serviceFile;
  });

  const coveredRoutes = Object.values(results.backendIntegration.serviceCoverage).filter(Boolean).length;
  log(`   Backend Routes Covered: ${coveredRoutes}/${backendRoutes.length}`, 
    coveredRoutes === backendRoutes.length ? 'green' : 'yellow');
}

// Generate Report
function generateReport() {
  log('\n📊 Generating Report...', 'cyan');
  
  const report = {
    timestamp: new Date().toISOString(),
    structure: results.structure,
    dependencies: results.dependencies,
    configuration: results.configuration,
    navigation: results.navigation,
    services: results.services,
    components: results.components,
    screens: results.screens,
    api: results.api,
    authentication: results.authentication,
    types: results.types,
    dataPersistence: results.dataPersistence,
    backendIntegration: results.backendIntegration,
    issues: results.issues,
    warnings: results.warnings,
    summary: {
      totalIssues: results.issues.length,
      totalWarnings: results.warnings.length,
      overallHealth: results.issues.length === 0 ? 'good' : results.issues.length < 3 ? 'degraded' : 'poor',
    },
  };

  // Save JSON report
  const jsonPath = path.join(PROJECT_ROOT, 'docs/MOBILE_APP_AUDIT_REPORT.json');
  const reportDir = path.dirname(jsonPath);
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  log(`   📄 JSON Report: ${jsonPath}`, 'cyan');

  // Generate Markdown report
  let markdown = '# Mobile App Comprehensive Audit Report\n\n';
  markdown += `**Generated:** ${new Date().toLocaleString()}\n\n`;
  
  markdown += `## Executive Summary\n\n`;
  markdown += `- **Total Issues:** ${report.summary.totalIssues}\n`;
  markdown += `- **Total Warnings:** ${report.summary.totalWarnings}\n`;
  markdown += `- **Overall Health:** ${report.summary.overallHealth.toUpperCase()}\n\n`;

  markdown += `## Project Structure\n\n`;
  markdown += `- **Screens:** ${report.structure.counts?.screens || 0}\n`;
  markdown += `- **Components:** ${report.structure.counts?.components || 0}\n`;
  markdown += `- **Services:** ${report.structure.counts?.services || 0}\n\n`;

  markdown += `## Dependencies\n\n`;
  markdown += `- **Total Dependencies:** ${report.dependencies.total || 0}\n`;
  markdown += `- **Required Dependencies:** ${Object.values(report.dependencies.required || {}).filter(Boolean).length}/${Object.keys(report.dependencies.required || {}).length}\n\n`;

  markdown += `## Navigation\n\n`;
  markdown += `- **Registered Screens:** ${report.navigation.screens?.length || 0}\n`;
  markdown += `- **Navigation Types:** ${report.navigation.types?.exists ? '✅ Present' : '❌ Missing'}\n\n`;

  markdown += `## API Integration\n\n`;
  markdown += `- **API Config:** ${report.api.configExists ? '✅ Present' : '❌ Missing'}\n`;
  markdown += `- **Services Using API:** ${report.api.servicesUsingApi || 0}\n`;
  markdown += `- **Services with Error Handling:** ${report.api.servicesWithErrorHandling || 0}\n\n`;

  markdown += `## Authentication\n\n`;
  markdown += `- **Auth Context:** ${report.authentication.contextExists ? '✅ Present' : '❌ Missing'}\n`;
  markdown += `- **Login Screen:** ${report.authentication.loginScreen?.exists ? '✅ Present' : '❌ Missing'}\n\n`;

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

  const mdPath = path.join(PROJECT_ROOT, 'docs/MOBILE_APP_AUDIT_REPORT.md');
  fs.writeFileSync(mdPath, markdown);
  log(`   📄 Markdown Report: ${mdPath}`, 'cyan');

  return report;
}

// Main execution
async function main() {
  log('\n📱 Mobile App Comprehensive Audit', 'blue');
  log('='.repeat(80), 'blue');

  auditStructure();
  auditDependencies();
  auditConfiguration();
  auditNavigation();
  auditServices();
  auditComponents();
  auditScreens();
  auditAPI();
  auditAuthentication();
  auditTypes();
  auditDataPersistence();
  auditBackendIntegration();

  const report = generateReport();

  log('\n📋 Summary', 'blue');
  log('='.repeat(80), 'blue');
  log(`Screens: ${report.structure.counts?.screens || 0}`, 'cyan');
  log(`Components: ${report.structure.counts?.components || 0}`, 'cyan');
  log(`Services: ${report.structure.counts?.services || 0}`, 'cyan');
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

