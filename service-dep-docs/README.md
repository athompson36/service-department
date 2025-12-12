# PROPER Management Real Business Data

This folder contains real data from PROPER Management's current business tools that needs to be integrated into the new system.

## Files

### `material_list_database.pdf`
**Purpose**: Material/parts database containing the current catalog of electrical parts and materials.

**Status**: ✅ **PARSED AND FORMATTED**

The PDF has been parsed and formatted into structured data files:

- **`material_list_parsed.json`** - Structured JSON format ready for database import
- **`material_list_parsed.csv`** - CSV format for easy viewing/editing in Excel/Sheets

**Data Structure**:
- **89 materials** total
- **Categories**: Boxes, Conduit, Connectors, Covers, Fittings
- **Item Numbers**: Original part numbers preserved
- **Metadata**: Size, type, material, and other attributes extracted

**Import Process**:
1. Use the import script: `backend/scripts/import-materials.ts`
2. Run with dry-run first: `ts-node scripts/import-materials.ts --dry-run`
3. Import for real: `ts-node scripts/import-materials.ts`
4. Data will be imported into `Part` table with:
   - Original item number as `part_number`
   - Category assignment
   - Full metadata preserved in `metadata_json`
   - Import source tracking

**See**: `../docs/data_integration_guide.md` for detailed import process

### `Master Petroleum Materials.xlsx`
**Purpose**: Petroleum and jet fuel storage system materials used for GFK airport work.

**Status**: ✅ **PARSED AND FORMATTED**

The Excel file has been parsed and formatted into structured data:

- **`petroleum_materials_parsed.json`** - Structured JSON format ready for database import

**Data Structure**:
- **35 materials** total
- **Suppliers**: DSG (32 items), BSE (3 items)
- **Categories**: Connectors, Conduit, Fittings, Wire & Cable, Boxes, Breakers & Panels, Hardware, Covers
- **Special Features**: Explosion-proof (X-PRF) rated equipment for hazardous locations
- **Pricing**: Includes price per unit for each item

**Import Process**:
1. Use the import script: `backend/scripts/import-petroleum-materials.ts`
2. Run with dry-run first: `ts-node scripts/import-petroleum-materials.ts --dry-run`
3. Import for real: `ts-node scripts/import-petroleum-materials.ts`
4. This script will:
   - Create Supplier records (DSG, BSE)
   - Create Part records for each material
   - Create SupplierPart records linking parts to suppliers with pricing

**See**: `PETROLEUM_IMPORT_NOTES.md` for detailed import process

### `IMG_7990.jpeg`, `IMG_7991.jpeg`, `IMG_7992.jpeg`, `IMG_7993.jpeg`
**Purpose**: Screenshots/images from current business tools showing:
- Job forms and workflows
- Customer intake screens
- Material selection interfaces
- Invoice/quote templates

**Integration Plan**:
- Analyze during Phase 3 to understand current workflows
- Use OCR to extract form structures and field mappings
- Reference for UI/UX design decisions
- Extract any historical data if present

**Processing**:
- Use OCR service (OpenAI Vision API or Tesseract) to extract text/data
- Map extracted data to new system entities
- Preserve as reference documentation

## Integration Timeline

- **Phase 1-2**: Schema design should accommodate import fields (see `data_model_sketch.md`)
- **Phase 3**: Material database import and image analysis
  - ✅ Data already parsed and formatted
  - Ready to import once database schema is created
  - Use `backend/scripts/import-materials.ts` script
- **Phase 4+**: Use imported data for quoting, invoicing, and materials tracking

## Quick Import Guide

Once the database schema is set up (Phase 1), you can import the materials:

```bash
cd backend

# Dry run (test without making changes)
ts-node scripts/import-materials.ts --dry-run

# Actual import
ts-node scripts/import-materials.ts

# Or specify a different file
ts-node scripts/import-materials.ts --file ../service-dep-docs/material_list_parsed.json
```

The script will:
- Check for existing parts (by item number) to avoid duplicates
- Create new Part records with all metadata
- Provide a summary of created/skipped/errors

## Notes

- All original data should be preserved in database `metadata_json` fields
- Import process should be idempotent (can be run multiple times safely)
- Data validation should flag any anomalies or missing critical fields
- Create backup before any bulk import operations

