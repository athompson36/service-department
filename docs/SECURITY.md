# Security Guide

This guide covers security best practices, implemented security measures, and security audit procedures.

## Table of Contents

- [Implemented Security Measures](#implemented-security-measures)
- [Security Middleware](#security-middleware)
- [Input Validation](#input-validation)
- [File Upload Security](#file-upload-security)
- [API Security](#api-security)
- [Security Audit](#security-audit)
- [Best Practices](#best-practices)

## Implemented Security Measures

### 1. Request Size Limits

Request body size is limited to prevent DoS attacks:

```typescript
app.use(requestSizeLimit(10 * 1024 * 1024)); // 10MB limit
```

### 2. XSS Protection Headers

All responses include security headers:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy` (configurable per route)

### 3. Request Sanitization

All request bodies and query parameters are automatically sanitized to remove:
- Null bytes
- Control characters
- Potentially dangerous characters

### 4. Input Validation

All API endpoints use validation utilities:
- Email validation
- Phone validation
- URL validation
- Address validation
- ID format validation
- Required field validation

### 5. File Upload Security

File uploads are validated for:
- File type (MIME type and extension)
- File size limits
- Dangerous file extensions
- MIME type/extension mismatch
- Null bytes in filenames

## Security Middleware

### Request Size Limit

```typescript
import { requestSizeLimit } from './middleware/security';

app.use(requestSizeLimit(10 * 1024 * 1024)); // 10MB
```

### XSS Protection

```typescript
import { xssProtection } from './middleware/security';

app.use(xssProtection);
```

### Request Sanitization

```typescript
import { sanitizeRequest } from './middleware/security';

app.use(sanitizeRequest);
```

### Basic Rate Limiting

```typescript
import { basicRateLimit } from './middleware/security';

// 100 requests per 15 minutes per IP
app.use('/api', basicRateLimit(15 * 60 * 1000, 100));
```

## Input Validation

### Using Validation Utilities

```typescript
import { validateEmail, validatePhone, validateId, sanitizeString } from '../utils/validation';

// Validate email
if (!validateEmail(email)) {
  throw new ValidationError('Invalid email format');
}

// Validate phone
if (!validatePhone(phone)) {
  throw new ValidationError('Invalid phone format');
}

// Sanitize string
const safeInput = sanitizeString(userInput, 255);
```

### Validation Middleware

```typescript
import { validateBody } from '../middleware/validation';

router.post('/endpoint', 
  validateBody(validateCustomer),
  asyncHandler(async (req, res) => {
    // req.body is validated
  })
);
```

## File Upload Security

### Enhanced File Validation

```typescript
import { validateFileUpload } from '../middleware/security';

const fileValidation = validateFileUpload(req.file);
if (!fileValidation.valid) {
  throw new ValidationError(fileValidation.error);
}
```

### Multer Configuration

File uploads are configured with:
- File type filtering
- Size limits (50MB for files, 10MB for receipts)
- Safe filename generation
- Secure storage paths

## API Security

### Authentication

All protected routes require API key authentication:

```typescript
import { authenticateApiKey } from '../middleware/auth';

router.get('/protected', authenticateApiKey, handler);
```

### Authorization

Role-based access control:

```typescript
import { requireAdmin, requireStaff } from '../middleware/authorization';

router.post('/admin-only', authenticateApiKey, requireAdmin, handler);
```

### API Key Management

- API keys are hashed with bcrypt
- Keys can have custom rate limits
- Keys can expire
- Keys can be deactivated

## Security Audit

### Running the Security Audit

```bash
node scripts/security-audit.js
```

The audit checks for:
- SQL injection vulnerabilities
- XSS vulnerabilities
- Hardcoded secrets
- Missing input validation
- Insecure file operations
- Missing authentication

### Audit Results

The audit generates a report with:
- **Critical/High Issues**: Must be fixed immediately
- **Warnings**: Should be reviewed and addressed

## Best Practices

### 1. Always Validate Input

```typescript
// ✅ Good
const email = req.body.email;
if (!validateEmail(email)) {
  throw new ValidationError('Invalid email');
}

// ❌ Bad
const email = req.body.email; // No validation
```

### 2. Sanitize User Input

```typescript
// ✅ Good
const name = sanitizeString(req.body.name, 255);

// ❌ Bad
const name = req.body.name; // Not sanitized
```

### 3. Use Parameterized Queries

```typescript
// ✅ Good (Prisma handles this automatically)
await prisma.customer.findUnique({ where: { id } });

// ❌ Bad (never do this)
await prisma.$queryRaw`SELECT * FROM customers WHERE id = ${id}`;
```

### 4. Validate File Uploads

```typescript
// ✅ Good
const validation = validateFileUpload(req.file);
if (!validation.valid) {
  throw new ValidationError(validation.error);
}

// ❌ Bad
// No validation
```

### 5. Use Environment Variables for Secrets

```typescript
// ✅ Good
const apiKey = process.env.OPENAI_API_KEY;

// ❌ Bad
const apiKey = 'sk-1234567890abcdef';
```

### 6. Implement Rate Limiting

```typescript
// ✅ Good
app.use('/api', basicRateLimit(15 * 60 * 1000, 100));

// ❌ Bad
// No rate limiting
```

### 7. Set Security Headers

```typescript
// ✅ Good
app.use(xssProtection);

// ❌ Bad
// No security headers
```

## Security Checklist

- [x] Request size limits implemented
- [x] XSS protection headers set
- [x] Request sanitization middleware
- [x] Input validation utilities
- [x] File upload validation
- [x] SQL injection prevention (Prisma)
- [x] API key authentication
- [x] Role-based authorization
- [ ] CSRF protection (pending)
- [ ] API key rotation mechanism (pending)
- [ ] Advanced rate limiting with Redis (pending)
- [ ] Audit logging for sensitive operations (pending)

## Reporting Security Issues

If you discover a security vulnerability:

1. **Do NOT** create a public issue
2. Contact the development team directly
3. Provide detailed information about the vulnerability
4. Allow time for the issue to be addressed before disclosure

## Related Documentation

- [Error Handling & Logging](./ERROR_TRACKING_SETUP.md)
- [API Documentation](./API_DOCUMENTATION.md)
- [Developer Guide](./DEVELOPER_GUIDE.md)

