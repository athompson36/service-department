# Building the macOS Admin App

## Prerequisites

1. **Node.js** (v18 or higher)
2. **npm** (comes with Node.js)

## Build Steps

### 1. Install Dependencies

```bash
cd admin-app
npm install
```

This will install:
- Electron
- Electron Builder
- React and dependencies
- ESBuild (for bundling)

### 2. Build the Renderer Process

The React app needs to be bundled before building the Electron app:

```bash
npm run build:renderer
```

This creates `public/app.bundle.js` from the source files.

### 3. Build the macOS App

```bash
npm run build:mac
```

This will:
- Bundle the renderer process
- Package the Electron app
- Create a DMG and ZIP file in the `dist` directory

## Output

After building, you'll find:
- `dist/Service Department Admin-1.0.0.dmg` - macOS disk image for distribution
- `dist/Service Department Admin-1.0.0-mac.zip` - ZIP archive of the app

## Development Mode

To run in development mode (with hot reload):

```bash
npm run dev
```

Note: Development mode expects a dev server on `http://localhost:3000`. For production builds, the app uses the bundled files.

## Troubleshooting

### "Cannot find module" errors
- Run `npm install` to ensure all dependencies are installed

### Build fails with bundling errors
- Check that all imports in `public/app.js` are correct
- Ensure all source files exist in `src/`

### Electron Builder errors
- Make sure you're on macOS (required for building macOS apps)
- Check that you have sufficient disk space
- Try cleaning: `rm -rf dist node_modules && npm install`






