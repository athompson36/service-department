# Encryption at Rest

This document describes the encryption at rest implementation for sensitive data in the Service Department application.

## Overview

Sensitive data stored in the database is encrypted using AES-256-GCM (Galois/Counter Mode), which provides both confidentiality and authenticity. This ensures that even if the database is compromised, sensitive data remains protected.

## What Gets Encrypted

The following sensitive fields are automatically encrypted:

### BankAccount Model
- `plaidAccessToken`: Plaid API access tokens

### User Model
- `passwordHash`: User password hashes (if password authentication is implemented)

### Future Fields
Additional fields can be added to the encryption configuration as needed:
- API keys
- OAuth tokens
- Credit card numbers
- SSNs
- Other PII

## Encryption Service

### Configuration

The encryption service uses the following configuration:

- **Algorithm**: AES-256-GCM
- **Key Length**: 256 bits (32 bytes)
- **IV Length**: 128 bits (16 bytes)
- **Salt Length**: 256 bits (32 bytes)
- **Tag Length**: 128 bits (16 bytes)
- **Key Derivation**: PBKDF2 with 100,000 iterations

### Environment Variable

Set the `ENCRYPTION_KEY` environment variable:

```bash
# Generate a secure key
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# Set in .env
ENCRYPTION_KEY=your-generated-key-here
```

**Important**: 
- The key must be at least 32 characters long
- Store the key securely (use a secrets manager in production)
- Never commit the key to version control
- Rotate keys periodically

## Usage

### Automatic Encryption/Decryption

The Prisma middleware automatically encrypts data on write and decrypts on read:

```typescript
import { PrismaClient } from '@prisma/client';
import { encryptedFieldMiddleware } from './utils/encryptedField';

const prisma = new PrismaClient();

// Add middleware
prisma.$use(encryptedFieldMiddleware());

// Use normally - encryption/decryption happens automatically
const bankAccount = await prisma.bankAccount.create({
  data: {
    name: 'Checking Account',
    plaidAccessToken: 'token-123', // Automatically encrypted
  },
});

// Reading automatically decrypts
console.log(bankAccount.plaidAccessToken); // 'token-123' (decrypted)
```

### Manual Encryption/Decryption

For manual operations:

```typescript
import { encryptionService } from './services/encryptionService';

// Encrypt
const encrypted = encryptionService.encrypt('sensitive-data');

// Decrypt
const decrypted = encryptionService.decrypt(encrypted);
```

### Field-Level Helpers

```typescript
import { encryptField, decryptField } from './utils/encryptedField';

// Encrypt a specific field
const encrypted = encryptField('BankAccount', 'plaidAccessToken', 'token-123');

// Decrypt a specific field
const decrypted = decryptField('BankAccount', 'plaidAccessToken', encrypted);
```

## Adding New Encrypted Fields

### 1. Update Prisma Schema

Add the field to your model (as `@db.Text` for encrypted fields):

```prisma
model MyModel {
  id        String  @id @default(cuid())
  sensitiveData String? @db.Text // Will be encrypted
  // ...
}
```

### 2. Update Encryption Configuration

Add the field to `ENCRYPTED_FIELDS`:

```typescript
// backend/src/utils/encryptedField.ts
export const ENCRYPTED_FIELDS: Record<string, string[]> = {
  BankAccount: ['plaidAccessToken'],
  User: ['passwordHash'],
  MyModel: ['sensitiveData'], // Add here
};
```

### 3. Migrate Existing Data

If you're adding encryption to existing data:

```typescript
// Migration script
import { prisma } from './lib/prisma';
import { encryptionService } from './services/encryptionService';

async function migrateEncryption() {
  const records = await prisma.myModel.findMany();
  
  for (const record of records) {
    if (record.sensitiveData && !encryptionService.isEncrypted(record.sensitiveData)) {
      await prisma.myModel.update({
        where: { id: record.id },
        data: {
          sensitiveData: encryptionService.encrypt(record.sensitiveData),
        },
      });
    }
  }
}
```

## Key Management

### Key Generation

Generate a secure encryption key:

```bash
# Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# Using OpenSSL
openssl rand -base64 32
```

### Key Rotation

To rotate encryption keys:

1. **Generate new key**: Create a new `ENCRYPTION_KEY`
2. **Re-encrypt data**: Migrate all encrypted data to use new key
3. **Update environment**: Set new key in production
4. **Verify**: Test decryption with new key
5. **Remove old key**: Securely delete old key

**Migration script for key rotation**:

```typescript
import { EncryptionService } from './services/encryptionService';

const oldService = new EncryptionService(process.env.OLD_ENCRYPTION_KEY);
const newService = new EncryptionService(process.env.NEW_ENCRYPTION_KEY);

async function rotateKeys() {
  const records = await prisma.bankAccount.findMany();
  
  for (const record of records) {
    if (record.plaidAccessToken) {
      try {
        // Decrypt with old key
        const decrypted = oldService.decrypt(record.plaidAccessToken);
        
        // Encrypt with new key
        const reEncrypted = newService.encrypt(decrypted);
        
        // Update record
        await prisma.bankAccount.update({
          where: { id: record.id },
          data: { plaidAccessToken: reEncrypted },
        });
      } catch (error) {
        console.error(`Failed to rotate key for record ${record.id}`, error);
      }
    }
  }
}
```

## Security Considerations

### 1. Key Storage

- **Development**: Store in `.env` file (not in version control)
- **Production**: Use a secrets manager (AWS Secrets Manager, HashiCorp Vault, etc.)
- **Never**: Commit keys to version control or log them

### 2. Key Access

- Limit access to encryption keys
- Use role-based access control
- Audit key access
- Rotate keys regularly (annually recommended)

### 3. Database Security

- Encrypt database backups
- Use encrypted database connections (SSL/TLS)
- Restrict database access
- Enable database-level encryption if available

### 4. Application Security

- Keep encryption service secure
- Don't log encrypted values
- Use secure key derivation
- Validate encrypted data integrity

## Performance

### Impact

Encryption/decryption adds minimal overhead:

- **Encryption**: ~1-2ms per field
- **Decryption**: ~1-2ms per field
- **Total**: Negligible for most use cases

### Optimization

- Only encrypt sensitive fields
- Cache decrypted values when appropriate
- Use database indexes on non-encrypted fields for queries

## Testing

### Unit Tests

```typescript
import { encryptionService } from './services/encryptionService';

describe('EncryptionService', () => {
  it('should encrypt and decrypt data', () => {
    const plaintext = 'sensitive-data';
    const encrypted = encryptionService.encrypt(plaintext);
    const decrypted = encryptionService.decrypt(encrypted);
    
    expect(decrypted).toBe(plaintext);
    expect(encrypted).not.toBe(plaintext);
  });
  
  it('should detect encrypted values', () => {
    const plaintext = 'sensitive-data';
    const encrypted = encryptionService.encrypt(plaintext);
    
    expect(encryptionService.isEncrypted(encrypted)).toBe(true);
    expect(encryptionService.isEncrypted(plaintext)).toBe(false);
  });
});
```

## Troubleshooting

### Decryption Fails

If decryption fails:

1. **Check key**: Verify `ENCRYPTION_KEY` is correct
2. **Check format**: Ensure data is base64-encoded
3. **Check corruption**: Data may be corrupted
4. **Check key rotation**: May need to use old key

### Performance Issues

If encryption is slow:

1. **Check iterations**: Reduce PBKDF2 iterations (less secure)
2. **Check field count**: Reduce number of encrypted fields
3. **Check caching**: Cache decrypted values when possible

## Compliance

### GDPR

- Encryption helps protect personal data
- Enables secure data deletion
- Supports right to erasure

### HIPAA

- Encryption required for ePHI
- Use AES-256 or stronger
- Implement key management

### PCI DSS

- Encryption required for cardholder data
- Use strong encryption algorithms
- Secure key management

## References

- [NIST Encryption Standards](https://csrc.nist.gov/publications/detail/sp/800-175b/rev-1/final)
- [OWASP Cryptographic Storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- [AES-GCM Specification](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38d.pdf)

