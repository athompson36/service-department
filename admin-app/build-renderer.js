/**
 * ESBuild bundler for Electron renderer process
 * Bundles React app and extracts deterministically ordered CSS
 */

const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');

const entryPoint = path.join(__dirname, 'src', 'index.jsx');
const outfile = path.join(__dirname, 'public', 'app.bundle.js');
const cssOutfile = path.join(__dirname, 'public', 'app.bundle.css');

if (!fs.existsSync(path.join(__dirname, 'public'))) {
  fs.mkdirSync(path.join(__dirname, 'public'), { recursive: true });
}

function getCssSortWeight(relativePath) {
  const normalized = relativePath.replace(/\\/g, '/');
  if (normalized === 'theme/glassTheme.css') return 0;
  if (normalized === 'App.css') return 1;
  if (normalized.startsWith('components/')) return 2;
  if (normalized.startsWith('pages/')) return 3;
  if (normalized === 'theme/lightTheme.css') return 99; // Always last so light-theme overrides win
  return 50;
}

function collectCSS() {
  const cssFiles = [];
  const srcDir = path.join(__dirname, 'src');

  function walkDir(dir) {
    const files = fs.readdirSync(dir).sort();
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        walkDir(fullPath);
      } else if (file.endsWith('.css')) {
        cssFiles.push(fullPath);
      }
    }
  }

  if (fs.existsSync(srcDir)) {
    walkDir(srcDir);
  }

  cssFiles.sort((a, b) => {
    const relA = path.relative(srcDir, a);
    const relB = path.relative(srcDir, b);
    const diff = getCssSortWeight(relA) - getCssSortWeight(relB);
    return diff !== 0 ? diff : relA.localeCompare(relB);
  });

  const cssContents = [];
  for (const cssFile of cssFiles) {
    const content = fs.readFileSync(cssFile, 'utf8');
    const relativePath = path.relative(srcDir, cssFile);
    cssContents.push(`/* ${relativePath} */\n${content}`);
  }

  if (cssContents.length > 0) {
    const combinedCSS = cssContents.join('\n\n');
    fs.writeFileSync(cssOutfile, combinedCSS);
    const jsStats = fs.statSync(outfile);
    console.log('✅ Build completed successfully');
    console.log(`   CSS: ${cssFiles.length} files, ${(combinedCSS.length / 1024).toFixed(2)} KB`);
    console.log(`   JS: ${(jsStats.size / 1024).toFixed(2)} KB`);
    console.log(`   Total: ${((combinedCSS.length + jsStats.size) / 1024).toFixed(2)} KB`);
  } else {
    console.warn('⚠️  No CSS files found');
  }
}

const isProduction = process.env.NODE_ENV === 'production' || !process.argv.includes('--dev');

esbuild.build({
  entryPoints: [entryPoint],
  bundle: true,
  outfile: outfile,
  platform: 'browser',
  target: 'es2020',
  format: 'iife',
  minify: isProduction,
  sourcemap: isProduction ? false : 'inline',
  treeShaking: true,
  loader: {
    '.js': 'jsx',
    '.jsx': 'jsx',
    '.css': 'empty',
  },
  define: {
    'process.env.NODE_ENV': isProduction ? '"production"' : '"development"',
    'import.meta.env': '{}',
  },
  inject: [path.join(__dirname, 'process-shim.js')],
  legalComments: 'none',
  drop: isProduction ? ['console'] : [],
  keepNames: true,
  preserveSymlinks: false,
}).then(() => {
  collectCSS();
  console.log('✅ Renderer bundle built successfully');
  console.log(`   JS Output: ${outfile}`);
}).catch((error) => {
  console.error('❌ Build failed:', error);
  process.exit(1);
});
