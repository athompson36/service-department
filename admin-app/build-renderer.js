/**
 * ESBuild bundler for Electron renderer process
 * Bundles React app and extracts CSS for production
 */

const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');

const entryPoint = path.join(__dirname, 'src', 'index.jsx');
const outfile = path.join(__dirname, 'public', 'app.bundle.js');
const cssOutfile = path.join(__dirname, 'public', 'app.bundle.css');

// Ensure public directory exists
if (!fs.existsSync(path.join(__dirname, 'public'))) {
  fs.mkdirSync(path.join(__dirname, 'public'), { recursive: true });
}

// Collect all CSS files from src directory
function collectCSS() {
  const cssFiles = [];
  const srcDir = path.join(__dirname, 'src');
  
  function walkDir(dir) {
    const files = fs.readdirSync(dir);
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

// Build JavaScript bundle (CSS will be handled separately)
const isProduction = process.env.NODE_ENV === 'production' || !process.argv.includes('--dev');

esbuild.build({
  entryPoints: [entryPoint],
  bundle: true,
  outfile: outfile,
  platform: 'browser',
  target: 'es2020',
  format: 'iife',
  minify: isProduction,
  sourcemap: isProduction ? false : 'inline', // Source maps in dev, none in production
  treeShaking: true, // Enable tree shaking
  loader: {
    '.js': 'jsx',
    '.jsx': 'jsx',
    '.css': 'empty', // CSS files excluded from JS bundle
  },
  define: {
    'process.env.NODE_ENV': isProduction ? '"production"' : '"development"',
    'import.meta.env': '{}', // Define as empty object for Electron compatibility
  },
  inject: [path.join(__dirname, 'process-shim.js')], // Inject process polyfill
  legalComments: 'none', // Remove comments in production
  drop: isProduction ? ['console'] : [], // Remove console in production
  // Help ESBuild handle circular dependencies
  keepNames: true, // Keep function names for better debugging
  preserveSymlinks: false, // Resolve symlinks
}).then(() => {
  collectCSS();
  console.log('✅ Renderer bundle built successfully');
  console.log(`   JS Output: ${outfile}`);
}).catch((error) => {
  console.error('❌ Build failed:', error);
  process.exit(1);
});

