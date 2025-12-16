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
    console.log('✅ CSS files collected and bundled');
    console.log(`   Found ${cssFiles.length} CSS files`);
    console.log(`   Output: ${cssOutfile}`);
    console.log(`   CSS size: ${(combinedCSS.length / 1024).toFixed(2)} KB`);
  } else {
    console.warn('⚠️  No CSS files found');
  }
}

// Build JavaScript bundle (CSS will be handled separately)
esbuild.build({
  entryPoints: [entryPoint],
  bundle: true,
  outfile: outfile,
  platform: 'browser',
  target: 'es2020',
  format: 'iife',
  minify: true,
  sourcemap: false,
  loader: {
    '.js': 'jsx',
    '.jsx': 'jsx',
    '.css': 'empty', // CSS files excluded from JS bundle
  },
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  inject: [],
}).then(() => {
  collectCSS();
  console.log('✅ Renderer bundle built successfully');
  console.log(`   JS Output: ${outfile}`);
}).catch((error) => {
  console.error('❌ Build failed:', error);
  process.exit(1);
});

