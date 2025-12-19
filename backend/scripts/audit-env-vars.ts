/**
 * Environment Variable Security Audit Script
 * Audits environment variables for security issues
 */

import * as fs from 'fs';
import * as path from 'path';

interface EnvVarIssue {
  variable: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  issue: string;
  recommendation: string;
  location: string;
}

interface AuditResult {
  totalVariables: number;
  issues: EnvVarIssue[];
  missingRequired: string[];
  exposedSecrets: string[];
  weakDefaults: string[];
}

// Define sensitive variables that should never be exposed
const SENSITIVE_VARS = [
  'DATABASE_URL',
  'OPENAI_API_KEY',
  'OPENAI_API_KEY_*',
  'SENDGRID_API_KEY',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_ACCOUNT_SID',
  'PLAID_SECRET',
  'PLAID_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REFRESH_TOKEN',
  'QUICKBOOKS_CLIENT_SECRET',
  'REDIS_URL',
  'SESSION_SECRET',
  'JWT_SECRET',
  'API_KEY',
  'PASSWORD',
  'SECRET',
  'TOKEN',
  'AUTH',
];

// Required variables for production
const REQUIRED_VARS = [
  'DATABASE_URL',
  'NODE_ENV',
  'PORT',
];

// Variables that should have strong defaults
const STRONG_DEFAULT_VARS = [
  'NODE_ENV',
  'PORT',
  'MAX_FILE_SIZE',
  'MAX_REQUEST_SIZE',
  'RATE_LIMIT_WINDOW',
  'RATE_LIMIT_MAX',
];

/**
 * Scan a file for environment variable usage
 */
function scanFile(filePath: string): EnvVarIssue[] {
  const issues: EnvVarIssue[] = [];
  
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    
    // Check for hardcoded secrets
    const secretPatterns = [
      /(?:password|secret|key|token|auth)\s*[:=]\s*['"]([^'"]+)['"]/gi,
      /(?:api[_-]?key|apikey)\s*[:=]\s*['"]([^'"]+)['"]/gi,
    ];
    
    lines.forEach((line, index) => {
      secretPatterns.forEach(pattern => {
        const matches = line.matchAll(pattern);
        for (const match of matches) {
          if (match[1] && match[1].length > 10) {
            issues.push({
              variable: 'HARDCODED_SECRET',
              severity: 'critical',
              issue: `Potential hardcoded secret found in ${path.basename(filePath)}:${index + 1}`,
              recommendation: 'Move all secrets to environment variables. Never commit secrets to version control.',
              location: `${filePath}:${index + 1}`,
            });
          }
        }
      });
      
      // Check for process.env usage without validation
      const envVarMatch = line.match(/process\.env\.(\w+)/);
      if (envVarMatch) {
        const varName = envVarMatch[1];
        
        // Check if sensitive variable is used without proper handling
        if (SENSITIVE_VARS.some(sensitive => 
          varName.includes(sensitive.replace('*', '')) || 
          sensitive.replace('*', '') === varName
        )) {
          // Check if it's used in a way that could expose it
          if (line.includes('console.log') || 
              line.includes('console.error') || 
              line.includes('res.json') ||
              line.includes('res.send')) {
            issues.push({
              variable: varName,
              severity: 'critical',
              issue: `Sensitive environment variable ${varName} may be exposed in logs or responses`,
              recommendation: 'Never log or return sensitive environment variables. Use masking or filtering.',
              location: `${filePath}:${index + 1}`,
            });
          }
        }
        
        // Check for weak defaults
        if (STRONG_DEFAULT_VARS.includes(varName)) {
          const defaultMatch = line.match(/process\.env\.\w+\s*\|\|\s*['"]([^'"]+)['"]/);
          if (defaultMatch && defaultMatch[1]) {
            // Check if default is weak (e.g., 'development' in production)
            if (varName === 'NODE_ENV' && defaultMatch[1] === 'development') {
              issues.push({
                variable: varName,
                severity: 'high',
                issue: `NODE_ENV defaults to 'development' which is insecure for production`,
                recommendation: 'Always set NODE_ENV explicitly in production. Do not use development defaults.',
                location: `${filePath}:${index + 1}`,
              });
            }
          }
        }
      }
    });
  } catch (error) {
    console.error(`Error scanning file ${filePath}:`, error);
  }
  
  return issues;
}

/**
 * Recursively scan directory for TypeScript/JavaScript files
 */
function scanDirectory(dirPath: string, issues: EnvVarIssue[] = []): EnvVarIssue[] {
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      
      // Skip node_modules, .git, dist, build directories
      if (entry.isDirectory()) {
        if (['node_modules', '.git', 'dist', 'build', '.next', 'coverage'].includes(entry.name)) {
          continue;
        }
        scanDirectory(fullPath, issues);
      } else if (entry.isFile()) {
        // Scan TypeScript and JavaScript files
        if (entry.name.endsWith('.ts') || 
            entry.name.endsWith('.js') || 
            entry.name.endsWith('.tsx') || 
            entry.name.endsWith('.jsx')) {
          const fileIssues = scanFile(fullPath);
          issues.push(...fileIssues);
        }
      }
    }
  } catch (error) {
    console.error(`Error scanning directory ${dirPath}:`, error);
  }
  
  return issues;
}

/**
 * Check for .env files that might be committed
 */
function checkEnvFiles(): EnvVarIssue[] {
  const issues: EnvVarIssue[] = [];
  const envFiles = [
    '.env',
    '.env.local',
    '.env.production',
    '.env.development',
  ];
  
  envFiles.forEach(envFile => {
    const envPath = path.join(process.cwd(), envFile);
    if (fs.existsSync(envPath)) {
      // Check if .env is in .gitignore
      const gitignorePath = path.join(process.cwd(), '.gitignore');
      if (fs.existsSync(gitignorePath)) {
        const gitignoreContent = fs.readFileSync(gitignorePath, 'utf-8');
        if (!gitignoreContent.includes(envFile) && !gitignoreContent.includes('.env*')) {
          issues.push({
            variable: envFile,
            severity: 'critical',
            issue: `${envFile} exists but is not in .gitignore`,
            recommendation: `Add ${envFile} to .gitignore to prevent committing secrets`,
            location: gitignorePath,
          });
        }
      } else {
        issues.push({
          variable: envFile,
          severity: 'critical',
          issue: `${envFile} exists but .gitignore is missing`,
          recommendation: 'Create .gitignore and add .env* to prevent committing secrets',
          location: process.cwd(),
        });
      }
    }
  });
  
  return issues;
}

/**
 * Main audit function
 */
function auditEnvironmentVariables(): AuditResult {
  console.log('🔍 Starting environment variable security audit...\n');
  
  const issues: EnvVarIssue[] = [];
  const missingRequired: string[] = [];
  const exposedSecrets: string[] = [];
  const weakDefaults: string[] = [];
  
  // Check for .env files
  const envFileIssues = checkEnvFiles();
  issues.push(...envFileIssues);
  
  // Scan source code
  const srcPath = path.join(process.cwd(), 'src');
  if (fs.existsSync(srcPath)) {
    console.log('📁 Scanning source code...');
    const codeIssues = scanDirectory(srcPath);
    issues.push(...codeIssues);
  }
  
  // Check required variables
  REQUIRED_VARS.forEach(varName => {
    if (!process.env[varName]) {
      missingRequired.push(varName);
    }
  });
  
  // Categorize issues
  issues.forEach(issue => {
    if (issue.severity === 'critical' && issue.variable !== 'HARDCODED_SECRET') {
      if (issue.issue.includes('exposed')) {
        exposedSecrets.push(issue.variable);
      }
    }
    if (issue.issue.includes('defaults')) {
      weakDefaults.push(issue.variable);
    }
  });
  
  // Count unique variables
  const uniqueVars = new Set(issues.map(i => i.variable));
  
  return {
    totalVariables: uniqueVars.size,
    issues,
    missingRequired,
    exposedSecrets,
    weakDefaults,
  };
}

/**
 * Print audit results
 */
function printResults(result: AuditResult): void {
  console.log('\n📊 Audit Results\n');
  console.log(`Total Variables Scanned: ${result.totalVariables}`);
  console.log(`Total Issues Found: ${result.issues.length}\n`);
  
  if (result.issues.length === 0 && result.missingRequired.length === 0) {
    console.log('✅ No security issues found!\n');
    return;
  }
  
  // Group issues by severity
  const critical = result.issues.filter(i => i.severity === 'critical');
  const high = result.issues.filter(i => i.severity === 'high');
  const medium = result.issues.filter(i => i.severity === 'medium');
  const low = result.issues.filter(i => i.severity === 'low');
  
  if (critical.length > 0) {
    console.log(`🔴 Critical Issues (${critical.length}):`);
    critical.forEach(issue => {
      console.log(`  • ${issue.variable}: ${issue.issue}`);
      console.log(`    Location: ${issue.location}`);
      console.log(`    Recommendation: ${issue.recommendation}\n`);
    });
  }
  
  if (high.length > 0) {
    console.log(`🟠 High Priority Issues (${high.length}):`);
    high.forEach(issue => {
      console.log(`  • ${issue.variable}: ${issue.issue}`);
      console.log(`    Location: ${issue.location}`);
      console.log(`    Recommendation: ${issue.recommendation}\n`);
    });
  }
  
  if (medium.length > 0) {
    console.log(`🟡 Medium Priority Issues (${medium.length}):`);
    medium.forEach(issue => {
      console.log(`  • ${issue.variable}: ${issue.issue}`);
      console.log(`    Recommendation: ${issue.recommendation}\n`);
    });
  }
  
  if (low.length > 0) {
    console.log(`🔵 Low Priority Issues (${low.length}):`);
    low.forEach(issue => {
      console.log(`  • ${issue.variable}: ${issue.issue}`);
      console.log(`    Recommendation: ${issue.recommendation}\n`);
    });
  }
  
  if (result.missingRequired.length > 0) {
    console.log(`⚠️  Missing Required Variables:`);
    result.missingRequired.forEach(varName => {
      console.log(`  • ${varName}`);
    });
    console.log('');
  }
  
  // Summary
  console.log('\n📋 Summary:');
  console.log(`  Critical: ${critical.length}`);
  console.log(`  High: ${high.length}`);
  console.log(`  Medium: ${medium.length}`);
  console.log(`  Low: ${low.length}`);
  console.log(`  Missing Required: ${result.missingRequired.length}\n`);
}

// Run audit if executed directly
if (require.main === module) {
  const result = auditEnvironmentVariables();
  printResults(result);
  
  // Exit with error code if critical issues found
  const criticalCount = result.issues.filter(i => i.severity === 'critical').length;
  if (criticalCount > 0 || result.missingRequired.length > 0) {
    process.exit(1);
  }
}

export { auditEnvironmentVariables, printResults };

