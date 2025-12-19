# Data Retention Policies

This document outlines the data retention policies for the Service Department application. These policies ensure compliance with legal requirements, optimize storage, and maintain data hygiene.

## Overview

Data retention policies define how long different types of data should be retained before being archived or deleted. These policies are based on:

- **Legal Requirements**: Tax, employment, and business record retention laws
- **Business Needs**: Operational requirements for historical data
- **Storage Optimization**: Managing database size and performance

## Retention Periods

### Financial Records (7 Years)

These records must be retained for **7 years** (2,555 days) to comply with tax and legal requirements:

- **Invoices**: All invoices and invoice records
- **Payments**: Payment transactions and records
- **Bank Transactions**: All bank transaction records
- **Supplier Invoices**: Supplier invoice records
- **Receipts**: Receipt images and extracted data

**Rationale**: IRS and most state tax authorities require retention of financial records for 7 years.

### Job Records (5 Years)

These records are retained for **5 years** (1,825 days) for business operations:

- **Jobs**: Completed or cancelled jobs
- **Quotes**: Rejected or expired quotes
- **Time Cards**: Employee time card records

**Rationale**: Sufficient for business operations, warranty claims, and customer service inquiries.

### Communication Records (3 Years)

These records are retained for **3 years** (1,095 days):

- **Emails**: Email communications
- **Notifications**: System notifications

**Rationale**: Reasonable period for reference while managing storage costs.

### Audit Logs (1 Year)

These records are retained for **1 year** (365 days):

- **Audit Logs**: System audit trail records

**Rationale**: Most security and compliance issues are identified within a year.

### Temporary Data (90 Days)

These records are retained for **90 days**:

- **Files**: Unattached files (not associated with jobs, invoices, or quotes)

**Rationale**: Temporary files should be cleaned up regularly to manage storage.

### User Data (2 Years)

Inactive user data is retained for **2 years** (730 days) after last login:

- **Users**: Inactive user accounts (no login for 2+ years)

**Rationale**: Balance between data retention and privacy (GDPR, CCPA compliance).

## Policy Application

### Automatic Application

Data retention policies can be applied automatically via:

1. **Scheduled Cron Job**: Run daily/weekly to apply policies
2. **Manual Script**: Run on-demand via `npm run retention:apply`

### Dry Run Mode

Always test policies in dry-run mode first:

```bash
npm run retention:apply -- --dry-run
```

This shows what would be deleted without actually deleting anything.

### Apply Specific Entity

Apply retention policy for a specific entity:

```bash
npm run retention:apply -- --entity=Invoice
```

### Apply All Policies

Apply all retention policies:

```bash
npm run retention:apply
```

## Archiving

### Before Deletion

For critical records (financial, jobs), data is archived before deletion:

1. **Export**: Records are exported to backup format (JSON/CSV)
2. **Storage**: Archived to secure backup storage (S3, encrypted storage)
3. **Metadata**: Archive metadata stored in database
4. **Deletion**: Original records deleted from production database

### Archive Access

Archived data can be restored if needed:

- Contact system administrator
- Provide business justification
- Restore from backup storage

## Compliance Considerations

### Legal Requirements

- **Tax Records**: 7 years (IRS requirement)
- **Employment Records**: 5-7 years (varies by jurisdiction)
- **Business Records**: Varies by type and jurisdiction

### Privacy Regulations

- **GDPR**: Right to erasure (data deletion requests)
- **CCPA**: Right to deletion
- **HIPAA**: Healthcare data retention (if applicable)

### Industry Standards

- **Financial Services**: 7 years minimum
- **Healthcare**: Varies by record type
- **General Business**: 3-7 years typical

## Customization

### Modifying Retention Periods

Retention periods can be customized in `dataRetentionService.ts`:

```typescript
export const DEFAULT_RETENTION_POLICIES: RetentionPolicy[] = [
  {
    entity: 'Invoice',
    retentionDays: 2555, // Modify this value
    description: 'Custom description',
  },
  // ...
];
```

### Adding New Policies

Add new retention policies:

```typescript
{
  entity: 'NewEntity',
  retentionDays: 365,
  condition: (record) => record.status === 'archived', // Optional
  archiveBeforeDelete: true, // Optional
  description: 'Description of policy',
}
```

## Monitoring

### Retention Reports

Generate retention reports to monitor policy application:

```bash
npm run retention:report
```

### Metrics

Track retention metrics:

- Records deleted per policy
- Storage space freed
- Archive size
- Policy application errors

## Best Practices

### 1. Regular Reviews

- Review retention policies annually
- Update based on legal/regulatory changes
- Adjust based on business needs

### 2. Documentation

- Document all policy changes
- Maintain audit trail of deletions
- Keep archive metadata

### 3. Testing

- Always test in dry-run mode first
- Test on staging environment
- Verify archive functionality

### 4. Backup

- Ensure backups are current before deletion
- Verify archive storage is accessible
- Test restore procedures

### 5. Compliance

- Consult legal/compliance team
- Review industry-specific requirements
- Document compliance decisions

## Exceptions

### Legal Holds

If data is subject to a legal hold:

1. **Suspend Deletion**: Do not delete data under legal hold
2. **Document**: Record legal hold details
3. **Resume**: Resume deletion after hold is lifted

### Business Exceptions

For business-critical data:

1. **Flag Records**: Mark records as "retain indefinitely"
2. **Exclude from Policy**: Add condition to exclude from deletion
3. **Manual Review**: Review before deletion

## Incident Response

### Accidental Deletion

If data is accidentally deleted:

1. **Stop Process**: Immediately stop retention process
2. **Assess Impact**: Determine what was deleted
3. **Restore**: Restore from archive if available
4. **Review**: Review and fix retention policy
5. **Document**: Document incident and resolution

## Automation

### Cron Job Setup

Set up automated retention policy application:

```bash
# Add to crontab (runs weekly on Sunday at 2 AM)
0 2 * * 0 cd /path/to/project && npm run retention:apply
```

### CI/CD Integration

Integrate into deployment pipeline:

```yaml
# .github/workflows/data-retention.yml
name: Data Retention
on:
  schedule:
    - cron: '0 2 * * 0'  # Weekly
jobs:
  apply-retention:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - run: npm install
      - run: npm run retention:apply -- --dry-run
```

## References

- [IRS Record Retention](https://www.irs.gov/businesses/small-businesses-self-employed/recordkeeping)
- [GDPR Right to Erasure](https://gdpr.eu/right-to-be-forgotten/)
- [CCPA Data Deletion](https://oag.ca.gov/privacy/ccpa)
- [NIST Data Retention Guidelines](https://www.nist.gov/)

