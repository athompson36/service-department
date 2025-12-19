# Code Quality Setup Guide

This guide describes the code quality tools and configurations for the Service Department Management System.

## Overview

The project uses ESLint and Prettier for code quality and formatting across all applications:
- **Backend** - TypeScript/Node.js
- **Admin App** - JavaScript/React/Electron
- **Mobile App** - TypeScript/React Native

## ESLint Configuration

### Backend (TypeScript)

**File:** `backend/.eslintrc.js`

- TypeScript-specific rules
- Node.js environment
- Jest testing support
- Recommended TypeScript rules

**Usage:**
```bash
cd backend
npm run lint        # Check for issues
npm run lint:fix    # Auto-fix issues
```

### Admin App (JavaScript/React)

**File:** `admin-app/.eslintrc.js`

- React-specific rules
- Electron environment
- Browser environment
- Recommended ESLint rules

**Usage:**
```bash
cd admin-app
npm run lint        # Check for issues
npm run lint:fix    # Auto-fix issues
```

### Mobile App (TypeScript/React Native)

**File:** `mobile/.eslintrc.js`

- TypeScript-specific rules
- React Native-specific rules
- React hooks rules
- Recommended rules for React Native

**Usage:**
```bash
cd mobile
npm run lint        # Check for issues
npm run lint:fix    # Auto-fix issues
```

## Prettier Configuration

All applications share the same Prettier configuration:

**File:** `.prettierrc` (in each app directory)

```json
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 100,
  "tabWidth": 2,
  "useTabs": false,
  "arrowParens": "avoid",
  "endOfLine": "lf"
}
```

**Usage:**
```bash
# Backend
cd backend
npm run format        # Format code
npm run format:check  # Check formatting

# Admin App
cd admin-app
npm run format        # Format code
npm run format:check  # Check formatting

# Mobile App
cd mobile
npm run format        # Format code
npm run format:check  # Check formatting
```

## EditorConfig

**File:** `.editorconfig` (root)

Ensures consistent coding styles across different editors:
- UTF-8 encoding
- LF line endings
- 2-space indentation
- Trim trailing whitespace
- Insert final newline

## Pre-commit Hooks (Recommended)

### Using Husky

```bash
# Install Husky
npm install --save-dev husky

# Initialize
npx husky install

# Add pre-commit hook
npx husky add .husky/pre-commit "npm run lint && npm run format:check"
```

### Manual Pre-commit

Before committing:
```bash
# Run linter
npm run lint

# Format code
npm run format

# Run tests
npm test
```

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Code Quality

on: [push, pull_request]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm install
      - run: npm run lint
      - run: npm run format:check
```

## Code Review Guidelines

### What to Check

1. **Code Style**
   - Follows ESLint rules
   - Formatted with Prettier
   - Consistent with existing code

2. **Type Safety** (TypeScript)
   - No `any` types (or justified)
   - Proper type definitions
   - Type guards where needed

3. **Best Practices**
   - No console.log (use logger)
   - Proper error handling
   - Async/await usage
   - No unused variables

4. **Testing**
   - Tests written for new features
   - Tests pass
   - Good test coverage

5. **Documentation**
   - Code comments where needed
   - JSDoc for public functions
   - Updated README/docs if needed

## Common Issues & Fixes

### ESLint Errors

**Unused variables:**
```typescript
// Bad
const unused = value;

// Good
const _unused = value; // Prefix with _ to ignore
// Or remove if truly unused
```

**Any types:**
```typescript
// Bad
function process(data: any) { }

// Good
function process(data: unknown) { }
// Or define proper type
```

### Prettier Conflicts

**Line length:**
- Default: 100 characters
- Break long lines appropriately
- Use Prettier's automatic formatting

**Quotes:**
- Use single quotes (JavaScript/TypeScript)
- Double quotes for JSX attributes (if needed)

## IDE Integration

### VS Code

**Recommended Extensions:**
- ESLint
- Prettier
- EditorConfig

**Settings (`.vscode/settings.json`):**
```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "eslint.validate": [
    "javascript",
    "javascriptreact",
    "typescript",
    "typescriptreact"
  ]
}
```

### Other IDEs

- **WebStorm/IntelliJ:** Built-in ESLint and Prettier support
- **Sublime Text:** Install ESLint and Prettier packages
- **Vim/Neovim:** Use ALE or coc-eslint

## Best Practices

1. **Run Linter Before Committing**
   ```bash
   npm run lint
   ```

2. **Format Code Before Committing**
   ```bash
   npm run format
   ```

3. **Fix Auto-fixable Issues**
   ```bash
   npm run lint:fix
   ```

4. **Check Formatting in CI**
   ```bash
   npm run format:check
   ```

5. **Use Editor Integration**
   - Enable format on save
   - Enable ESLint auto-fix on save
   - Use EditorConfig plugin

## Configuration Files

### Backend
- `backend/.eslintrc.js` - ESLint configuration
- `backend/.prettierrc` - Prettier configuration

### Admin App
- `admin-app/.eslintrc.js` - ESLint configuration
- `admin-app/.prettierrc` - Prettier configuration
- `admin-app/.editorconfig` - Editor configuration

### Mobile App
- `mobile/.eslintrc.js` - ESLint configuration
- `mobile/.prettierrc` - Prettier configuration

### Root
- `.editorconfig` - Editor configuration (applies to all)

## Troubleshooting

### ESLint Not Working

1. **Check installation:**
   ```bash
   npm list eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin
   ```

2. **Clear cache:**
   ```bash
   npm run lint -- --clear-cache
   ```

3. **Check configuration:**
   - Verify `.eslintrc.js` exists
   - Check parser and plugins are installed
   - Verify file extensions in scripts

### Prettier Not Working

1. **Check installation:**
   ```bash
   npm list prettier
   ```

2. **Check configuration:**
   - Verify `.prettierrc` exists
   - Check file patterns in scripts

3. **Clear cache:**
   ```bash
   npm run format
   ```

## Resources

- [ESLint Documentation](https://eslint.org/docs/latest/)
- [Prettier Documentation](https://prettier.io/docs/en/)
- [EditorConfig Documentation](https://editorconfig.org/)
- [TypeScript ESLint](https://typescript-eslint.io/)

