# Package Replacement Plan

## Summary
This document tracks the replacement of vulnerable packages with maintained alternatives.

## Replacements

### 1. node-quickbooks → @apigrate/quickbooks
- **Status**: ⚠️ Note: The current code uses OAuth 1.0 style tokens. Modern QuickBooks API uses OAuth 2.0.
- **Alternative**: `@apigrate/quickbooks` (maintained, supports OAuth 2.0)
- **Files to update**:
  - `src/services/quickbooksService.ts` - Main service file
  - `src/routes/quickbooks.ts` - Route handlers
  - `src/types/node-quickbooks.d.ts` - Type definitions (may need update)

### 2. xlsx → exceljs
- **Status**: ✅ Ready to replace
- **Alternative**: `exceljs` (actively maintained, more secure)
- **Files to update**:
  - `src/services/importService.ts` - Excel parsing
  - `src/services/partsImportService.ts` - Parts import from Excel
  - `src/routes/parts.ts` - Parts route Excel handling
  - `src/utils/export.ts` - Excel export (currently just CSV)

## Implementation Notes

### QuickBooks Migration
The current implementation uses OAuth 1.0 tokens. The new library uses OAuth 2.0, which requires:
- Different authentication flow
- Token refresh mechanism
- Updated API calls

**Recommendation**: Consider keeping node-quickbooks for now if OAuth 1.0 is required, or migrate to OAuth 2.0 with @apigrate/quickbooks.

### Excel Migration
exceljs has a different API:
- `XLSX.read()` → `ExcelJS.Workbook.load()`
- `XLSX.readFile()` → `ExcelJS.Workbook.load()`
- `XLSX.utils.sheet_to_json()` → Manual iteration over rows
- `XLSX.writeFile()` → `workbook.xlsx.writeFile()`

## Testing Checklist
- [ ] QuickBooks integration tests
- [ ] Excel import functionality
- [ ] Excel export functionality
- [ ] Parts import from Excel
- [ ] Generic import service

