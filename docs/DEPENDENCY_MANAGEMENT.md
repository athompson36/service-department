# Dependency Management Guide

Comprehensive guide for managing dependencies across the Service Department Management System.

## Table of Contents

- [Overview](#overview)
- [Dependency Management Script](#dependency-management-script)
- [Security Audits](#security-audits)
- [Updating Dependencies](#updating-dependencies)
- [Finding Unused Dependencies](#finding-unused-dependencies)
- [License Compliance](#license-compliance)
- [Vulnerability Management](#vulnerability-management)
- [Best Practices](#best-practices)

## Overview

The Service Department system consists of three applications, each with its own dependencies:

- **Backend**: Node.js/TypeScript with Express, Prisma, and various integrations
- **Admin App**: React/Electron desktop application
- **Mobile App**: React Native/Expo mobile application

### Current Dependency Status

- **Backend**: 30+ production dependencies, 15+ dev dependencies
- **Admin App**: 6 production dependencies, 10+ dev dependencies
- **Mobile App**: 20+ production dependencies, 8+ dev dependencies

## Dependency Management Script

The `dependency-manager.sh` script provides tools for managing dependencies across all applications.

### Usage

```bash
./scripts/dependency-manager.sh <command> [options]
```

### Commands

#### Security Audit

Run security audit on all applications:

```bash
./scripts/dependency-manager.sh audit
```

This runs `npm audit` on each application and reports vulnerabilities.

#### Check Outdated Dependencies

Check for outdated dependencies:

```bash
./scripts/dependency-manager.sh outdated
```

Shows which packages have newer versions available.

#### Update Dependencies

Update dependencies interactively:

```bash
# Update all apps
./scripts/dependency-manager.sh update

# Update specific app
./scripts/dependency-manager.sh update backend
```

#### Update All Dependencies

Update all dependencies non-interactively:

```bash
./scripts/dependency-manager.sh update:all
```

⚠️ **Warning**: Always test after updating dependencies!

#### Find Unused Dependencies

Find unused dependencies (requires `depcheck`):

```bash
npm install -g depcheck
./scripts/dependency-manager.sh unused
```

#### Check Licenses

Check license compliance (requires `license-checker`):

```bash
npm install -g license-checker
./scripts/dependency-manager.sh licenses
```

#### Check Vulnerabilities

Check for known vulnerabilities:

```bash
./scripts/dependency-manager.sh vulnerabilities
```

#### Auto-fix Vulnerabilities

Attempt to auto-fix vulnerabilities:

```bash
./scripts/dependency-manager.sh fix
```

⚠️ **Warning**: Review changes and test thoroughly after auto-fixing!

#### Generate Report

Generate comprehensive dependency report:

```bash
./scripts/dependency-manager.sh report [output-file.md]
```

## Security Audits

### Manual Audit

Run security audit manually:

```bash
# Backend
cd backend
npm audit

# Admin App
cd admin-app
npm audit

# Mobile App
cd mobile
npm audit
```

### Automated Audit

The project includes a GitHub Actions workflow for automated security scanning:

- **File**: `.github/workflows/security-scan.yml`
- **Schedule**: Weekly on Sunday
- **Triggers**: Push to main/develop, pull requests

### Audit Levels

```bash
# Low severity and above
npm audit --audit-level=low

# Moderate severity and above (default)
npm audit --audit-level=moderate

# High severity and above
npm audit --audit-level=high

# Critical only
npm audit --audit-level=critical
```

### Fixing Vulnerabilities

1. **Auto-fix (safe updates):**
   ```bash
   npm audit fix
   ```

2. **Auto-fix (including breaking changes):**
   ```bash
   npm audit fix --force
   ```

3. **Manual fix:**
   - Review vulnerability details: `npm audit`
   - Update specific package: `npm update package-name`
   - Or install specific version: `npm install package-name@version`

## Updating Dependencies

### Update Strategy

1. **Check what's outdated:**
   ```bash
   npm outdated
   ```

2. **Update patch versions (safe):**
   ```bash
   npm update
   ```

3. **Update specific package:**
   ```bash
   npm install package-name@latest
   ```

4. **Update all to latest (risky):**
   ```bash
   npm install package-name@latest --save
   ```

### Update Workflow

1. **Create backup:**
   ```bash
   git commit -am "Backup before dependency update"
   ```

2. **Update dependencies:**
   ```bash
   ./scripts/dependency-manager.sh update
   ```

3. **Run tests:**
   ```bash
   npm test
   ```

4. **Check for breaking changes:**
   - Review changelogs
   - Check for deprecation warnings
   - Test critical functionality

5. **Commit changes:**
   ```bash
   git add package.json package-lock.json
   git commit -m "Update dependencies"
   ```

### Major Version Updates

For major version updates:

1. **Read migration guide** for the package
2. **Update in development** first
3. **Test thoroughly** before deploying
4. **Update documentation** if APIs changed

## Finding Unused Dependencies

### Using depcheck

Install depcheck:

```bash
npm install -g depcheck
```

Run check:

```bash
# Backend
cd backend
depcheck

# Admin App
cd admin-app
depcheck

# Mobile App
cd mobile
depcheck
```

### Manual Review

1. **Check imports:**
   ```bash
   # Find all imports
   grep -r "import.*package-name" src/
   grep -r "require.*package-name" src/
   ```

2. **Check package.json scripts:**
   - Some packages are only used in scripts
   - Check `package.json` scripts section

3. **Check configuration files:**
   - Some packages are used in config files
   - Check `.eslintrc`, `jest.config`, etc.

## License Compliance

### Check Licenses

Install license-checker:

```bash
npm install -g license-checker
```

Check licenses:

```bash
# Backend
cd backend
license-checker --summary

# Full report
license-checker --json > licenses.json
```

### License Types

Common licenses in Node.js projects:

- **MIT**: Permissive, most common
- **Apache-2.0**: Permissive, requires attribution
- **ISC**: Permissive, similar to MIT
- **BSD**: Permissive variants
- **GPL**: Copyleft, requires source code sharing
- **LGPL**: Lesser GPL, more permissive

### License Compliance Checklist

- [ ] Review all licenses
- [ ] Identify GPL/LGPL dependencies
- [ ] Check company policy on licenses
- [ ] Document license usage
- [ ] Add license file if required

## Vulnerability Management

### Monitoring Vulnerabilities

1. **Regular audits:**
   ```bash
   npm audit
   ```

2. **Automated scanning:**
   - GitHub Dependabot
   - Snyk
   - npm audit in CI/CD

3. **Stay informed:**
   - Subscribe to security advisories
   - Monitor package maintainer updates

### Vulnerability Response

1. **Assess severity:**
   - Critical: Fix immediately
   - High: Fix within 24 hours
   - Moderate: Fix within 1 week
   - Low: Fix in next update cycle

2. **Check if vulnerable:**
   ```bash
   npm audit
   ```

3. **Apply fix:**
   ```bash
   npm audit fix
   ```

4. **Test thoroughly:**
   ```bash
   npm test
   ```

5. **Deploy fix:**
   - Create hotfix branch
   - Deploy to production
   - Monitor for issues

### Known Vulnerabilities

Track known vulnerabilities in a security log:

```markdown
# Security Vulnerabilities Log

## 2024-12-18
- **Package**: express
- **Version**: 4.19.0
- **Vulnerability**: CVE-XXXX-XXXX
- **Severity**: High
- **Status**: Fixed in 4.19.1
- **Fixed**: 2024-12-19
```

## Best Practices

### 1. Regular Updates

- **Patch updates**: Weekly
- **Minor updates**: Monthly
- **Major updates**: Quarterly (with testing)

### 2. Version Pinning

**Development:**
```json
{
  "dependencies": {
    "package-name": "^1.2.3"  // Allow minor/patch updates
  }
}
```

**Production:**
```json
{
  "dependencies": {
    "package-name": "1.2.3"  // Pin exact version
  }
}
```

### 3. Lock Files

- **Always commit** `package-lock.json`
- **Never edit** lock files manually
- **Regenerate** after manual package.json edits

### 4. Security First

- Run `npm audit` before deploying
- Fix critical/high vulnerabilities immediately
- Monitor for new vulnerabilities

### 5. Test After Updates

- Run full test suite
- Test critical user flows
- Check for breaking changes

### 6. Document Changes

- Document major version updates
- Note breaking changes
- Update migration guides

### 7. Dependency Review

- Review new dependencies before adding
- Check license compatibility
- Verify maintenance status
- Check bundle size impact

## Tools

### Recommended Tools

1. **npm audit**: Built-in vulnerability scanner
2. **depcheck**: Find unused dependencies
3. **license-checker**: Check license compliance
4. **npm-check-updates**: Update package.json
5. **Snyk**: Advanced vulnerability scanning
6. **Dependabot**: Automated dependency updates

### Installation

```bash
# Global tools
npm install -g depcheck license-checker npm-check-updates

# Or use npx (no installation needed)
npx depcheck
npx license-checker
npx npm-check-updates
```

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Dependency Check

on:
  schedule:
    - cron: '0 0 * * 0'  # Weekly
  workflow_dispatch:

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npm audit --audit-level=moderate
```

## Resources

- [npm audit documentation](https://docs.npmjs.com/cli/v8/commands/npm-audit)
- [depcheck documentation](https://github.com/depcheck/depcheck)
- [license-checker documentation](https://github.com/davglass/license-checker)
- [Snyk](https://snyk.io/)
- [GitHub Dependabot](https://docs.github.com/en/code-security/dependabot)

