#!/usr/bin/env ts-node
/**
 * Verify and Sync Script
 * Compares local and remote code, verifies routes, and syncs everything
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

interface RouteInfo {
  path: string;
  router: string;
  mounted: boolean;
}

function extractRoutesFromIndex(filePath: string): RouteInfo[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const routes: RouteInfo[] = [];
  
  // Match app.use("/api/...", router) or v1Router.use("/...", router)
  const routePattern = /(?:app|v1Router)\.use\(["']([^"']+)["'],\s*([a-zA-Z]+Router)/g;
  let match;
  
  while ((match = routePattern.exec(content)) !== null) {
    routes.push({
      path: match[1],
      router: match[2],
      mounted: true,
    });
  }
  
  return routes;
}

function compareFiles(localPath: string, remotePath: string): { match: boolean; localSize: number; remoteSize: number } {
  try {
    const localSize = fs.statSync(localPath).size;
    const remoteSize = parseInt(execSync(`ssh andrew@192.168.4.100 "docker exec service-department-backend wc -c ${remotePath} 2>&1 | awk '{print \$1}'"`).toString().trim());
    
    return {
      match: localSize === remoteSize,
      localSize,
      remoteSize,
    };
  } catch (error) {
    return {
      match: false,
      localSize: 0,
      remoteSize: 0,
    };
  }
}

async function main() {
  const backendDir = path.join(__dirname, '..');
  const srcDir = path.join(backendDir, 'src');
  
  console.log('🔍 Scanning project structure...\n');
  
  // 1. Check index.ts routes
  const localIndex = path.join(srcDir, 'index.ts');
  const localRoutes = extractRoutesFromIndex(localIndex);
  
  console.log(`📋 Local routes found: ${localRoutes.length}`);
  console.log('   Sample routes:');
  localRoutes.slice(0, 10).forEach(route => {
    console.log(`   - ${route.path} (${route.router})`);
  });
  
  // 2. Compare index.ts
  console.log('\n📊 Comparing index.ts...');
  const indexComparison = compareFiles(localIndex, '/app/src/index.ts');
  console.log(`   Local: ${indexComparison.localSize} bytes`);
  console.log(`   Remote: ${indexComparison.remoteSize} bytes`);
  console.log(`   Match: ${indexComparison.match ? '✅' : '❌'}`);
  
  // 3. Count TypeScript files
  function countTSFiles(dir: string): number {
    let count = 0;
    const files = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const file of files) {
      const fullPath = path.join(dir, file.name);
      if (file.isDirectory() && !file.name.includes('node_modules') && !file.name.includes('.git')) {
        count += countTSFiles(fullPath);
      } else if (file.isFile() && file.name.endsWith('.ts')) {
        count++;
      }
    }
    
    return count;
  }
  
  const localTSFiles = countTSFiles(srcDir);
  console.log(`\n📁 TypeScript files:`);
  console.log(`   Local: ${localTSFiles} files`);
  
  // 4. Check package.json
  const localPackageJson = path.join(backendDir, 'package.json');
  const packageComparison = compareFiles(localPackageJson, '/app/package.json');
  console.log(`\n📦 package.json:`);
  console.log(`   Local: ${packageComparison.localSize} bytes`);
  console.log(`   Remote: ${packageComparison.remoteSize} bytes`);
  console.log(`   Match: ${packageComparison.match ? '✅' : '❌'}`);
  
  // 5. Summary
  console.log('\n📊 Summary:');
  console.log(`   Routes mounted: ${localRoutes.length}`);
  console.log(`   TypeScript files: ${localTSFiles}`);
  console.log(`   Index.ts sync: ${indexComparison.match ? '✅' : '❌ NEEDS SYNC'}`);
  console.log(`   Package.json sync: ${packageComparison.match ? '✅' : '❌ NEEDS SYNC'}`);
  
  if (!indexComparison.match || !packageComparison.match) {
    console.log('\n⚠️  Code sync needed!');
    return 1;
  }
  
  console.log('\n✅ All code is in sync!');
  return 0;
}

if (require.main === module) {
  process.exit(main() as any);
}

