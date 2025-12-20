# Payroll System - Quick Start Guide

## Overview

This guide provides a quick start for using the payroll system that has been implemented and deployed.

## Prerequisites

- Backend server running on port 4000
- Valid API key with appropriate permissions
- Database migrated with payroll tables
- Employee data in the system

## Quick Start

### 1. Create Employee Bank Account

Before processing payroll, employees need bank accounts for direct deposit:

```bash
curl -X POST http://localhost:4000/api/v1/employee-bank-accounts \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "employee-user-id",
    "accountType": "checking",
    "routingNumber": "123456789",
    "accountNumber": "987654321",
    "accountName": "John Doe",
    "bankName": "Test Bank",
    "isPrimary": true
  }'
```

### 2. Create Payroll Run

Create a new payroll period:

```bash
curl -X POST http://localhost:4000/api/v1/payroll/runs \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "periodStart": "2024-01-01T00:00:00Z",
    "periodEnd": "2024-01-15T23:59:59Z",
    "payDate": "2024-01-20T00:00:00Z"
  }'
```

### 3. Preview Payroll Calculation

Before creating entries, preview the calculation:

```bash
curl -X POST http://localhost:4000/api/v1/payroll/calculate \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "periodStart": "2024-01-01T00:00:00Z",
    "periodEnd": "2024-01-15T23:59:59Z",
    "payDate": "2024-01-20T00:00:00Z",
    "userId": "employee-user-id"
  }'
```

### 4. Approve Payroll

Once calculations are verified, approve the payroll:

```bash
curl -X POST http://localhost:4000/api/v1/payroll/runs/PAYROLL_RUN_ID/approve \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### 5. Process Payments

Process payments for approved payroll:

```bash
curl -X POST http://localhost:4000/api/v1/payroll/runs/PAYROLL_RUN_ID/process \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### 6. View Payroll History

Get an employee's payroll history:

```bash
curl -X GET http://localhost:4000/api/v1/payroll/employees/EMPLOYEE_USER_ID/history \
  -H "Authorization: Bearer YOUR_API_KEY"
```

## Common Workflows

### Weekly Payroll

1. Create payroll run for the week
2. System automatically calculates from time cards
3. Review and approve
4. Process payments

### Bi-weekly Payroll

1. Create payroll run for 2-week period
2. System aggregates time cards
3. Review calculations
4. Approve and process

### Monthly Payroll

1. Create payroll run for the month
2. System calculates all time cards
3. Review totals
4. Approve and process

## Integration Points

### Jobs Page
- Set `laborRate` per job
- Use `laborRateOverride` for special rates
- Labor costs automatically calculated

### Time Cards
- Time cards automatically linked to payroll entries
- Hours aggregated by payroll period
- Overtime calculated based on thresholds

### Bookkeeping
- View payroll summary: `GET /api/v1/bookkeeping/payroll-summary`
- Payroll expenses automatically categorized

### Tax Reporting
- View payroll tax summary: `GET /api/v1/tax/payroll-tax-summary`
- YTD totals tracked per employee

## Troubleshooting

### Payroll Run Not Creating Entries
- Check that time cards exist for the period
- Verify employees are active
- Ensure time cards are approved

### Payment Processing Fails
- Verify bank account is active and primary
- Check payment processor credentials
- Review payment status in payroll entry

### Calculation Errors
- Verify employee has valid pay rate
- Check that labor rates are set on jobs
- Ensure time cards have valid hours

## API Response Examples

### Payroll Run Response
```json
{
  "id": "clx123...",
  "runNumber": "PR-2024-001",
  "periodStart": "2024-01-01T00:00:00Z",
  "periodEnd": "2024-01-15T23:59:59Z",
  "payDate": "2024-01-20T00:00:00Z",
  "status": "draft",
  "totalGross": 15000.00,
  "totalDeductions": 2000.00,
  "totalNet": 13000.00,
  "employeeCount": 5
}
```

### Payroll Entry Response
```json
{
  "id": "clx456...",
  "userId": "user-123",
  "regularHours": 80.00,
  "overtimeHours": 10.00,
  "grossPay": 2000.00,
  "totalTaxes": 500.00,
  "totalDeductions": 200.00,
  "netPay": 1300.00,
  "paymentStatus": "pending"
}
```

## Security Notes

- Bank account numbers are encrypted at rest
- Only last 4 digits visible in API responses
- API key authentication required for all endpoints
- All sensitive data encrypted using AES-256-GCM

## Support

For issues or questions:
1. Check the comprehensive documentation in `/docs`
2. Review integration tests for usage examples
3. Check backend logs for error details
4. Verify database migration status

---

**Last Updated:** December 20, 2024

