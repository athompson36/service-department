# Material List Import Notes

## Data Summary

- **Total Items**: 89 materials
- **Categories**: 
  - Boxes: 19 items
  - Conduit: 30 items
  - Connectors: 29 items
  - Covers: 6 items
  - Fittings: 5 items

## Data Quality Notes

### Duplicate Item Numbers

⚠️ **Item #2415 appears twice** with different descriptions:
1. "1-Gang Bell Box"
2. "4-11/16" Sq 1/2" DP Box w/Bracket"

**Action Required**: Verify which is correct or if one should have a different item number. The import script will handle this by checking for existing parts, but you may want to resolve this before import.

### Category Assignments

Categories were assigned based on item descriptions:
- **Boxes**: All electrical boxes (bell boxes, cut-in boxes, square boxes, octagon boxes, etc.)
- **Conduit**: All conduit types (EMT, GRC, Flex, PVC, Sealight)
- **Connectors**: All connection fittings (set screw, compression, flex connectors, etc.)
- **Covers**: Blank covers, plaster rings, extension rings
- **Fittings**: Nipples, couplings, and other fittings

### Unit Assignments

- **Conduit items**: Assigned `ft` (feet) as default unit
- **All other items**: Assigned `each` as default unit

### Metadata Extraction

The following attributes were extracted into metadata where applicable:
- Size (e.g., "1/2\"", "3/4\"", "4\" Square")
- Type (e.g., "EMT", "GRC", "Bell Box", "Deep Box")
- Material (e.g., "Steel", "Metal")
- Special features (e.g., "w/Bracket", "w/Nails", "Gangable")
- Ratings (e.g., "Nema 3R")
- Knockout types (e.g., "Domed", "Combination")

## Import Process

1. **Review the data** in `material_list_parsed.csv` or `material_list_parsed.json`
2. **Resolve any duplicates** or data quality issues
3. **Run dry-run** to see what would be imported: `ts-node scripts/import-materials.ts --dry-run`
4. **Import the data**: `ts-node scripts/import-materials.ts`
5. **Verify** the import in the database

## Post-Import Tasks

After importing:
- Review imported parts in the database
- Update `isCommon` flag for frequently used items
- Update `isTruckStock` flag for items kept on the truck
- Add supplier information if available
- Add cost/pricing data if available
- Verify category assignments are correct

## File Formats

- **JSON** (`material_list_parsed.json`): Structured format for programmatic import
- **CSV** (`material_list_parsed.csv`): Human-readable format for review/editing

Both formats contain the same data, use whichever is more convenient for your workflow.











