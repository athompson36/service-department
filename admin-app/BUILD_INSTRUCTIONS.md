# Admin App Build Instructions

## Shell Issue Workaround

If you encounter `spawn /bin/zsh ENOENT` errors, you can build the app directly using Node.js without npm scripts.

## Method 1: Direct Node Execution (Recommended)

Run the build script directly with Node:

```bash
cd admin-app
node build-renderer.js
```

This will:
- Bundle all JavaScript files into `public/app.bundle.js`
- Collect all CSS files into `public/app.bundle.css`
- Complete the build process

## Method 2: Using the Build Script

If you have bash available:

```bash
cd admin-app
bash build.sh
```

## Method 3: Manual Build Steps

If both methods fail, you can manually verify the build:

1. **Check that build-renderer.js exists**:
   ```bash
   ls -la admin-app/build-renderer.js
   ```

2. **Run with Node directly**:
   ```bash
   cd admin-app
   node build-renderer.js
   ```

3. **Verify output files were created**:
   ```bash
   ls -la admin-app/public/app.bundle.js
   ls -la admin-app/public/app.bundle.css
   ```

## Expected Output

When the build succeeds, you should see:

```
✅ CSS files collected and bundled
   Found 20 CSS files
   Output: /path/to/admin-app/public/app.bundle.css
   CSS size: XX.XX KB
✅ Renderer bundle built successfully
   JS Output: /path/to/admin-app/public/app.bundle.js
```

## After Building

Once the build completes:

1. **Test the app**:
   ```bash
   cd admin-app
   npm start
   ```

   Or if npm doesn't work:
   ```bash
   cd admin-app
   npx electron .
   ```

2. **Verify the app works**:
   - App should launch
   - Login page should display with styles
   - After login, dashboard should render correctly
   - No blank screen

## Troubleshooting

### "Cannot find module 'esbuild'"
```bash
cd admin-app
npm install
```

### "Cannot find module 'electron'"
```bash
cd admin-app
npm install
```

### Build completes but app shows blank screen
1. Open DevTools (Cmd+Option+I in Electron)
2. Check Console for errors
3. Check Network tab - verify `app.bundle.css` loads (status 200)
4. Verify `public/app.bundle.css` file exists and has content

### CSS not loading
- Verify `public/index.html` has: `<link rel="stylesheet" href="./app.bundle.css">`
- Check that `public/app.bundle.css` file exists
- Check file permissions: `ls -la public/app.bundle.css`






