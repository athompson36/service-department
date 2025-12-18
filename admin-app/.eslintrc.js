/**
 * ESLint Configuration
 * Code quality and style enforcement
 */

module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true,
  },
  extends: [
    'eslint:recommended',
  ],
  parserOptions: {
    ecmaVersion: 2021,
    sourceType: 'module',
    ecmaFeatures: {
      jsx: true,
    },
  },
  rules: {
    // Disable console warnings (we use logger service)
    'no-console': 'off',
    // Warn about unused variables
    'no-unused-vars': ['warn', { 
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
    }],
    // Require consistent return
    'consistent-return': 'warn',
    // Warn about potential issues
    'no-else-return': 'warn',
    'prefer-const': 'warn',
    // React-specific (if using eslint-plugin-react)
    'react/prop-types': 'off', // We're using JS, not TS
  },
  settings: {
    react: {
      version: 'detect',
    },
  },
};

