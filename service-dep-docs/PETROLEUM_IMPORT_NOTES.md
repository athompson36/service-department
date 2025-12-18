# Petroleum Materials Import Notes

## Data Summary

- **Total Items**: 35 materials
- **Suppliers**: 
  - DSG (32 items)
  - BSE (3 items)
- **Categories**:
  - Connectors: 5 items
  - Conduit: 3 items
  - Fittings: 12 items
  - Wire & Cable: 2 items
  - Boxes: 3 items
  - Breakers & Panels: 3 items
  - Hardware: 5 items
  - Covers: 1 item
  - Hardware: 1 item

## Special Characteristics

### Explosion-Proof Equipment
Many items are rated for explosion-proof (X-PRF) applications, which is critical for petroleum and jet fuel storage systems.

### Supplier Information
- Each item includes supplier code (DSG or BSE)
- Supplier item numbers are preserved
- Manufacturer part numbers included where available
- Pricing information included (Price Per Unit)

### Application Context
All items are tagged with `application: "Petroleum/Jet Fuel Storage"` in metadata for easy filtering.

## Import Process

The import script (`backend/scripts/import-petroleum-materials.ts`) will:

1. **Create Suppliers**: Creates DSG and BSE supplier records if they don't exist
2. **Create Parts**: Creates Part records for each material
3. **Link to Suppliers**: Creates SupplierPart records linking parts to suppliers with pricing

### Usage

```bash
cd backend

# Dry run (test without making changes)
ts-node scripts/import-petroleum-materials.ts --dry-run

# Actual import
ts-node scripts/import-petroleum-materials.ts

# Or specify a different file
ts-node scripts/import-petroleum-materials.ts --file ../service-dep-docs/petroleum_materials_parsed.json
```

## Data Quality Notes

### Duplicate Handling
- Parts are matched by manufacturer part number OR name
- SupplierParts are matched by part + supplier + supplier SKU
- Duplicates are skipped with a message

### Pricing
- All prices are stored in `lastCost` field of SupplierPart
- Prices are in USD
- `lastCostUpdatedAt` is set to import date

### Missing Manufacturer Part Numbers
- Some items have empty manufacturer part numbers
- These are handled by matching on name only

## Post-Import Tasks

After importing:
- Review imported parts in the database
- Verify supplier information is correct
- Check pricing accuracy
- Update `isCommon` flag for frequently used items
- Update `isTruckStock` flag if applicable
- Consider adding contact information for DSG and BSE suppliers

## Integration with Regular Materials

These petroleum materials can coexist with the regular material list database:
- Both use the same Part table
- Supplier information links them together
- Categories are consistent across both imports
- The petroleum materials are tagged for easy identification

## Notes

- All original data is preserved in `metadata_json` fields
- Import process is idempotent (can be run multiple times safely)
- Supplier records are created automatically if they don't exist
- Pricing information is preserved in SupplierPart records











