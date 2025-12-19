# Code Cleanup Guide

Guide for cleaning up debug code, removing unused code, and improving code quality.

## Table of Contents

- [Overview](#overview)
- [Finding Console Statements](#finding-console-statements)
- [Removing Debug Code](#removing-debug-code)
- [Removing Unused Code](#removing-unused-code)
- [Code Refactoring](#code-refactoring)
- [Best Practices](#best-practices)

## Overview

This guide helps identify and clean up:
- Console.log statements (should use logger)
- Debug comments
- TODO comments
- Unused code
- Commented-out code

## Finding Console Statements

### Using the Script

```bash
# Find all console statements
./scripts/find-console-logs.sh

# Summary only
./scripts/find-console-logs.sh --summary

# Specific app
./scripts/find-console-logs.sh --backend
./scripts/find-console-logs.sh --admin
./scripts/find-console-logs.sh --mobile
```

### Manual Search

```bash
# Backend
grep -rn "console\." backend/src --exclude-dir=node_modules

# Admin App
grep -rn "console\." admin-app/src --exclude-dir=node_modules

# Mobile App
grep -rn "console\." mobile/src --exclude-dir=node_modules
```

## Removing Debug Code

### Console.log Replacement

**Before:**
```typescript
console.log('User created:', user);
console.error('Error:', error);
console.warn('Warning:', message);
```

**After (Backend):**
```typescript
import { logger } from './utils/logger';

logger.info('User created', { user });
logger.error('Error', error);
logger.warn('Warning', { message });
```

**After (Admin App):**
```javascript
import logger from './services/logger';

logger.info('User created', { user });
logger.error('Error', error);
logger.warn('Warning', { message });
```

**After (Mobile App):**
```typescript
import logger from './services/logger';

logger.info('User created', { user });
logger.error('Error', error);
logger.warn('Warning', { message });
```

### Debug Comments

Remove or convert to proper comments:

**Before:**
```typescript
// DEBUG: Remove this later
// TODO: Fix this
// FIXME: This is broken
```

**After:**
```typescript
// Note: This implementation may need optimization
// TODO: Fix performance issue (tracked in issue #123)
```

### TODO Comments

1. **Review all TODO comments:**
   ```bash
   grep -rn "TODO" backend/src admin-app/src mobile/src
   ```

2. **Decide:**
   - Implement if quick fix
   - Create issue if significant work
   - Remove if no longer relevant

3. **Format:**
   ```typescript
   // TODO: Description (tracked in issue #123)
   ```

## Removing Unused Code

### Finding Unused Code

1. **Unused functions:**
   ```bash
   # Use ESLint
   npm run lint
   ```

2. **Unused imports:**
   - ESLint will flag unused imports
   - Use IDE features to remove

3. **Unused variables:**
   - ESLint will flag unused variables
   - Prefix with `_` if intentionally unused

### Removing Commented Code

**Before:**
```typescript
// const oldFunction = () => {
//   // old implementation
// };
```

**After:**
```typescript
// Removed - see git history for old implementation
```

Or simply remove if not needed.

## Code Refactoring

### Extract Duplicate Code

**Before:**
```typescript
// Duplicate validation logic
function validateCustomer(data) {
  if (!data.name) throw new Error('Name required');
  if (!data.email) throw new Error('Email required');
}

function validateJob(data) {
  if (!data.name) throw new Error('Name required');
  if (!data.email) throw new Error('Email required');
}
```

**After:**
```typescript
// Shared validation utility
function validateRequired(data: Record<string, any>, fields: string[]) {
  for (const field of fields) {
    if (!data[field]) {
      throw new Error(`${field} is required`);
    }
  }
}

function validateCustomer(data) {
  validateRequired(data, ['name', 'email']);
}

function validateJob(data) {
  validateRequired(data, ['name', 'email']);
}
```

### Improve Code Organization

1. **Group related functions:**
   ```typescript
   // ✅ Good: Grouped by functionality
   export class CustomerService {
     static async create() { }
     static async update() { }
     static async delete() { }
   }
   ```

2. **Use consistent naming:**
   ```typescript
   // ✅ Good: Consistent naming
   async getCustomer(id: string) { }
   async getJob(id: string) { }
   async getInvoice(id: string) { }
   ```

3. **Extract constants:**
   ```typescript
   // ✅ Good: Constants extracted
   const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
   const DEFAULT_PAGE_SIZE = 20;
   ```

### Improve Type Safety

**Before:**
```typescript
function processData(data: any) {
  return data.value * 2;
}
```

**After:**
```typescript
interface Data {
  value: number;
}

function processData(data: Data): number {
  return data.value * 2;
}
```

### Add JSDoc Comments

**Before:**
```typescript
function calculateTotal(items) {
  return items.reduce((sum, item) => sum + item.price, 0);
}
```

**After:**
```typescript
/**
 * Calculate total price of items
 * @param items - Array of items with price property
 * @returns Total price as number
 */
function calculateTotal(items: Array<{ price: number }>): number {
  return items.reduce((sum, item) => sum + item.price, 0);
}
```

## Best Practices

### 1. Use Logger Instead of Console

- ✅ Use logger service
- ❌ Don't use console.log in production code
- ✅ Use appropriate log levels (info, warn, error, debug)

### 2. Remove Debug Code Before Committing

- ✅ Remove temporary debug statements
- ✅ Remove commented-out code
- ✅ Clean up test/debug code

### 3. Document Intent

- ✅ Use clear comments for complex logic
- ✅ Add JSDoc for public functions
- ✅ Document why, not what

### 4. Regular Cleanup

- ✅ Schedule regular code cleanup
- ✅ Review and remove unused code
- ✅ Update TODO comments

### 5. Use Tools

- ✅ ESLint for finding unused code
- ✅ Prettier for formatting
- ✅ TypeScript for type safety
- ✅ Scripts for finding console statements

## Cleanup Checklist

### Before Each Release

- [ ] Remove all console.log statements
- [ ] Remove debug comments
- [ ] Review and resolve TODO comments
- [ ] Remove unused imports
- [ ] Remove unused functions
- [ ] Remove commented-out code
- [ ] Run linter and fix issues
- [ ] Format code with Prettier

### Regular Maintenance

- [ ] Weekly: Review console statements
- [ ] Monthly: Review TODO comments
- [ ] Quarterly: Major code cleanup
- [ ] Annually: Full codebase audit

## Tools

### Scripts

- `./scripts/find-console-logs.sh` - Find console statements
- `./scripts/dependency-manager.sh` - Dependency management

### ESLint Rules

```javascript
// .eslintrc.js
rules: {
  'no-console': 'warn',  // Warn on console statements
  'no-unused-vars': 'warn',  // Warn on unused variables
  'no-debugger': 'error',  // Error on debugger statements
}
```

### Prettier

Format code automatically:

```bash
npm run format
```

## Resources

- [ESLint Rules](https://eslint.org/docs/rules/)
- [Prettier Documentation](https://prettier.io/docs/en/)
- [TypeScript Best Practices](https://www.typescriptlang.org/docs/handbook/declaration-files/do-s-and-don-ts.html)

