#!/usr/bin/env ts-node
/**
 * Fix Import Paths Script
 * Automatically fixes incorrect relative import paths in TypeScript files
 */

import * as fs from 'fs';
import * as path from 'path';

interface ImportFix {
  pattern: RegExp;
  replacement: string | ((match: string, ...args: any[]) => string);
  description: string;
  fileContext?: string; // Only apply in specific directories
}

const importFixes: ImportFix[] = [
  // Fix logger imports in services/ directory
  {
    pattern: /from ['"]\.\/logger['"]/g,
    replacement: "from '../utils/logger'",
    description: "Fix logger import in services",
    fileContext: 'services'
  },
  {
    pattern: /import logger from ['"]\.\.\/utils\/logger['"]/g,
    replacement: "import { logger } from '../utils/logger'",
    description: "Fix logger default import in services",
    fileContext: 'services'
  },
  {
    pattern: /import logger from ['"]\.\/logger['"]/g,
    replacement: "import { logger } from '../utils/logger'",
    description: "Fix logger default import in services (relative)",
    fileContext: 'services'
  },
  {
    pattern: /import \{ logger \} from ['"]\.\/logger['"]/g,
    replacement: "import { logger } from '../utils/logger'",
    description: "Fix logger named import in services",
    fileContext: 'services'
  },
  
  // Fix prisma imports
  {
    pattern: /from ['"]\.\/prisma['"]/g,
    replacement: "from '../lib/prisma'",
    description: "Fix prisma import",
    fileContext: 'services'
  },
  {
    pattern: /import \{ prisma \} from ['"]\.\/prisma['"]/g,
    replacement: "import prisma from '../lib/prisma'",
    description: "Fix prisma named import",
    fileContext: 'services'
  },
  
  // Fix asyncHandler imports
  {
    pattern: /from ['"]\.\/asyncHandler['"]/g,
    replacement: "from '../utils/errors'",
    description: "Fix asyncHandler import"
  },
  {
    pattern: /from ['"]\.\.\/utils\/asyncHandler['"]/g,
    replacement: "from '../utils/errors'",
    description: "Fix asyncHandler import path"
  },
  
  // Fix retry imports in services
  {
    pattern: /from ['"]\.\/retry['"]/g,
    replacement: "from '../utils/retry'",
    description: "Fix retry import in services",
    fileContext: 'services'
  },
  
  // Fix other utility imports in services (auditLogger, errorTracking, etc.)
  {
    pattern: /from ['"]\.\/(auditLogger|errorTracking|databaseValidation|dataMasking|apiKeyRotation|configValidator|queryOptimization|gracefulDegradation|logRotation|performanceLogger|export|oauthHelper)['"]/g,
    replacement: (match: string, utilName: string) => `from '../utils/${utilName}'`,
    description: "Fix utility imports in services",
    fileContext: 'services'
  },
  
  // Fix logger imports in utils/ directory (should be same directory)
  {
    pattern: /from ['"]\.\/logger['"]/g,
    replacement: "from './logger'",
    description: "Keep logger import in utils",
    fileContext: 'utils'
  },
];

function shouldApplyFix(filePath: string, fix: ImportFix): boolean {
  if (!fix.fileContext) {
    return true; // Apply to all files
  }
  
  const normalizedPath = filePath.replace(/\\/g, '/');
  return normalizedPath.includes(`/${fix.fileContext}/`);
}

function fixImportsInFile(filePath: string): { fixed: boolean; changes: string[] } {
  let content = fs.readFileSync(filePath, 'utf-8');
  const originalContent = content;
  const changes: string[] = [];
  
  for (const fix of importFixes) {
    if (shouldApplyFix(filePath, fix)) {
      const matches = content.match(fix.pattern);
      if (matches && matches.length > 0) {
        if (typeof fix.replacement === 'function') {
          content = content.replace(fix.pattern, fix.replacement as any);
        } else {
          content = content.replace(fix.pattern, fix.replacement);
        }
        changes.push(`${fix.description}: ${matches.length} occurrence(s)`);
      }
    }
  }
  
  const fixed = content !== originalContent;
  if (fixed) {
    fs.writeFileSync(filePath, content, 'utf-8');
  }
  
  return { fixed, changes };
}

function findTypeScriptFiles(dir: string, fileList: string[] = []): string[] {
  const files = fs.readdirSync(dir);
  
  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory() && !file.includes('node_modules') && !file.includes('.git')) {
      findTypeScriptFiles(filePath, fileList);
    } else if (file.endsWith('.ts') && !file.endsWith('.test.ts') && !file.endsWith('.spec.ts')) {
      fileList.push(filePath);
    }
  });
  
  return fileList;
}

async function main() {
  const backendDir = path.join(__dirname, '..');
  const srcDir = path.join(backendDir, 'src');
  
  console.log('🔍 Scanning for TypeScript files with incorrect import paths...\n');
  
  // Find all TypeScript files
  const allFiles = findTypeScriptFiles(srcDir);
  const files = allFiles.map(f => path.relative(srcDir, f));
  
  console.log(`Found ${files.length} TypeScript files to check\n`);
  
  let totalFixed = 0;
  const fixedFiles: Array<{ file: string; changes: string[] }> = [];
  
  for (const relativeFile of files) {
    const filePath = path.join(srcDir, relativeFile);
    const result = fixImportsInFile(filePath);
    
    if (result.fixed) {
      totalFixed++;
      fixedFiles.push({ file: relativeFile, changes: result.changes });
      console.log(`✅ Fixed: ${relativeFile}`);
      result.changes.forEach(change => console.log(`   - ${change}`));
    }
  }
  
  console.log(`\n📊 Summary:`);
  console.log(`   Total files checked: ${files.length}`);
  console.log(`   Files fixed: ${totalFixed}`);
  console.log(`   Files unchanged: ${files.length - totalFixed}`);
  
  if (fixedFiles.length > 0) {
    console.log(`\n📝 Fixed files:`);
    fixedFiles.forEach(({ file, changes }) => {
      console.log(`   - ${file} (${changes.length} fix(es))`);
    });
  }
  
  console.log('\n✨ Import path fixes complete!');
}

if (require.main === module) {
  main().catch(error => {
    console.error('❌ Error:', error);
    process.exit(1);
  });
}

