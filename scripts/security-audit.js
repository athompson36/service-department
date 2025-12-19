#!/usr/bin/env node

/**
 * Security Audit Script
 * Audits the codebase for common security vulnerabilities
 * 
 * Usage:
 *   node scripts/security-audit.js
 */

const fs = require('fs');
const path = require('path');

const issues = [];
const warnings = [];
const info = [];

// Directories to audit
const backendDir = path.join(__dirname, '../backend/src');
const adminAppDir = path.join(__dirname, '../admin-app/src');

/**
 * Check for SQL injection vulnerabilities
 */
function checkSQLInjection(filePath, content) {
  const lines = content.split('\n');
  const sqlPatterns = [
    /\$\{.*\}.*SELECT|INSERT|UPDATE|DELETE/i,
    /query\(.*\+.*\)/,
    /query\(.*\$\{.*\}/,
    /execute\(.*\+.*\)/,
    /execute\(.*\$\{.*\}/,
  ];

  lines.forEach((line, index) => {
    sqlPatterns.forEach(pattern => {
      if (pattern.test(line) && !line.includes('// SECURITY:') && !line.includes('Prisma')) {
        issues.push({
          type: 'sql_injection',
          file: filePath,
          line: index + 1,
          code: line.trim(),
          severity: 'high',
          message: 'Potential SQL injection vulnerability - use parameterized queries',
        });
      }
    });
  });
}

/**
 * Check for XSS vulnerabilities
 */
function checkXSS(filePath, content) {
  const lines = content.split('\n');
  const xssPatterns = [
    /innerHTML\s*=/,
    /dangerouslySetInnerHTML/,
    /eval\(/,
    /document\.write\(/,
  ];

  lines.forEach((line, index) => {
    xssPatterns.forEach(pattern => {
      if (pattern.test(line) && !line.includes('// SECURITY:') && !line.includes('sanitize')) {
        warnings.push({
          type: 'xss',
          file: filePath,
          line: index + 1,
          code: line.trim(),
          severity: 'medium',
          message: 'Potential XSS vulnerability - ensure content is sanitized',
        });
      }
    });
  });
}

/**
 * Check for hardcoded secrets
 */
function checkHardcodedSecrets(filePath, content) {
  const secretPatterns = [
    /password\s*[:=]\s*['"][^'"]+['"]/i,
    /api[_-]?key\s*[:=]\s*['"][^'"]+['"]/i,
    /secret\s*[:=]\s*['"][^'"]+['"]/i,
    /token\s*[:=]\s*['"][^'"]+['"]/i,
    /private[_-]?key\s*[:=]\s*['"][^'"]+['"]/i,
  ];

  const lines = content.split('\n');
  lines.forEach((line, index) => {
    secretPatterns.forEach(pattern => {
      if (pattern.test(line) && !line.includes('process.env') && !line.includes('// EXAMPLE') && !line.includes('// TEST')) {
        issues.push({
          type: 'hardcoded_secret',
          file: filePath,
          line: index + 1,
          code: line.trim(),
          severity: 'critical',
          message: 'Potential hardcoded secret - use environment variables',
        });
      }
    });
  });
}

/**
 * Check for missing input validation
 */
function checkInputValidation(filePath, content) {
  // Check route handlers that don't use validation
  if (filePath.includes('/routes/') && content.includes('req.body')) {
    const hasValidation = 
      content.includes('validate') ||
      content.includes('ValidationError') ||
      content.includes('sanitize') ||
      content.includes('validateBody') ||
      content.includes('validateJob') ||
      content.includes('validateCustomer');
    
    if (!hasValidation && content.includes('asyncHandler')) {
      warnings.push({
        type: 'missing_validation',
        file: filePath,
        severity: 'medium',
        message: 'Route handler may be missing input validation',
      });
    }
  }
}

/**
 * Check for insecure file operations
 */
function checkFileOperations(filePath, content) {
  const insecurePatterns = [
    /fs\.(readFile|writeFile|unlink)\(.*req\.(params|query|body)/,
    /exec\(.*req\./,
    /spawn\(.*req\./,
  ];

  const lines = content.split('\n');
  lines.forEach((line, index) => {
    insecurePatterns.forEach(pattern => {
      if (pattern.test(line) && !line.includes('// SECURITY:') && !line.includes('validate')) {
        issues.push({
          type: 'insecure_file_operation',
          file: filePath,
          line: index + 1,
          code: line.trim(),
          severity: 'high',
          message: 'File operation using user input - validate and sanitize paths',
        });
      }
    });
  });
}

/**
 * Check for missing authentication
 */
function checkAuthentication(filePath, content) {
  if (filePath.includes('/routes/') && !filePath.includes('health') && !filePath.includes('intake')) {
    const hasAuth = 
      content.includes('authenticateApiKey') ||
      content.includes('requireAdmin') ||
      content.includes('requireStaff') ||
      content.includes('optionalAuthenticateApiKey');
    
    if (!hasAuth && content.includes('Router') && content.includes('req: Request')) {
      warnings.push({
        type: 'missing_auth',
        file: filePath,
        severity: 'medium',
        message: 'Route may be missing authentication middleware',
      });
    }
  }
}

/**
 * Recursively scan directory
 */
function scanDirectory(dir, fileExtensions = ['.ts', '.tsx', '.js', '.jsx']) {
  const files = fs.readdirSync(dir, { withFileTypes: true });

  for (const file of files) {
    const filePath = path.join(dir, file.name);

    if (file.isDirectory()) {
      // Skip node_modules, dist, and test directories
      if (!['node_modules', 'dist', '__tests__', '.git'].includes(file.name)) {
        scanDirectory(filePath, fileExtensions);
      }
    } else if (file.isFile()) {
      const ext = path.extname(file.name);
      if (fileExtensions.includes(ext)) {
        try {
          const content = fs.readFileSync(filePath, 'utf-8');
          const relativePath = path.relative(path.join(__dirname, '..'), filePath);

          checkSQLInjection(relativePath, content);
          checkXSS(relativePath, content);
          checkHardcodedSecrets(relativePath, content);
          checkInputValidation(relativePath, content);
          checkFileOperations(relativePath, content);
          checkAuthentication(relativePath, content);
        } catch (error) {
          // Skip files that can't be read
        }
      }
    }
  }
}

/**
 * Generate report
 */
function generateReport() {
  console.log('='.repeat(80));
  console.log('SECURITY AUDIT REPORT');
  console.log('='.repeat(80));
  console.log();

  if (issues.length === 0 && warnings.length === 0) {
    console.log('✅ No security issues found!');
    console.log();
    return;
  }

  // Group by type
  const issuesByType = {};
  const warningsByType = {};

  issues.forEach(issue => {
    if (!issuesByType[issue.type]) {
      issuesByType[issue.type] = [];
    }
    issuesByType[issue.type].push(issue);
  });

  warnings.forEach(warning => {
    if (!warningsByType[warning.type]) {
      warningsByType[warning.type] = [];
    }
    warningsByType[warning.type].push(warning);
  });

  if (issues.length > 0) {
    console.log(`🔴 CRITICAL/HIGH SEVERITY ISSUES (${issues.length}):`);
    console.log('-'.repeat(80));
    
    Object.keys(issuesByType).forEach(type => {
      console.log(`\n${type.toUpperCase().replace(/_/g, ' ')} (${issuesByType[type].length}):`);
      issuesByType[type].forEach((issue, index) => {
        console.log(`  ${index + 1}. ${issue.file}:${issue.line || ''}`);
        console.log(`     Severity: ${issue.severity.toUpperCase()}`);
        console.log(`     ${issue.message}`);
        if (issue.code) {
          console.log(`     Code: ${issue.code.substring(0, 60)}...`);
        }
      });
    });
    console.log();
  }

  if (warnings.length > 0) {
    console.log(`🟡 WARNINGS (${warnings.length}):`);
    console.log('-'.repeat(80));
    
    Object.keys(warningsByType).forEach(type => {
      console.log(`\n${type.toUpperCase().replace(/_/g, ' ')} (${warningsByType[type].length}):`);
      warningsByType[type].forEach((warning, index) => {
        console.log(`  ${index + 1}. ${warning.file}:${warning.line || ''}`);
        console.log(`     Severity: ${warning.severity.toUpperCase()}`);
        console.log(`     ${warning.message}`);
        if (warning.code) {
          console.log(`     Code: ${warning.code.substring(0, 60)}...`);
        }
      });
    });
    console.log();
  }

  console.log('='.repeat(80));
  console.log('SUMMARY');
  console.log('='.repeat(80));
  console.log(`Critical/High Issues: ${issues.length}`);
  console.log(`Warnings: ${warnings.length}`);
  console.log();
  console.log('💡 Recommendations:');
  console.log('   1. Review and fix all critical/high severity issues');
  console.log('   2. Address warnings as needed');
  console.log('   3. Use parameterized queries (Prisma handles this)');
  console.log('   4. Sanitize all user inputs');
  console.log('   5. Use environment variables for secrets');
  console.log('   6. Validate file uploads');
  console.log('   7. Ensure all routes have proper authentication');
  console.log();
}

// Main execution
console.log('🔍 Running security audit...\n');

if (fs.existsSync(backendDir)) {
  console.log('📁 Scanning backend...');
  scanDirectory(backendDir);
}

if (fs.existsSync(adminAppDir)) {
  console.log('📁 Scanning admin app...');
  scanDirectory(adminAppDir);
}

generateReport();

if (issues.length > 0) {
  process.exit(1);
}

