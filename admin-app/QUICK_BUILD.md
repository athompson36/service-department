# Quick Build Guide

## If npm scripts fail due to shell issues:

### Option 1: Direct Node (Easiest)
```bash
cd admin-app
node build-renderer.js
```

### Option 2: Check if build already exists
```bash
ls -la admin-app/public/app.bundle.*
```

If files exist, you can skip the build and just run:
```bash
cd admin-app
npm start
```

### Option 3: Full rebuild
```bash
cd admin-app
rm -rf public/app.bundle.*
node build-renderer.js
npm start
```

## Verify Build Success

After building, check:
- ✅ `public/app.bundle.js` exists (should be large, >100KB)
- ✅ `public/app.bundle.css` exists (should be >10KB)
- ✅ `public/index.html` has CSS link tag

## Run the App

```bash
cd admin-app
npm start
```

Or:
```bash
cd admin-app
npx electron .
```






