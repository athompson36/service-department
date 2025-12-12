# Data Integration Guide – Real Business Data

This guide documents how to integrate the real business data from PROPER Management's current tools into the new system.

## Source Data Location

Real business data is stored in: `/service-dep-docs/`

Files:
- `material_list_database.pdf` - Material/parts database structure
- `Master Petroleum Materials.xlsx` - Petroleum and jet fuel storage materials (GFK airport work)
- `IMG_7990.jpeg`, `IMG_7991.jpeg`, `IMG_7992.jpeg`, `IMG_7993.jpeg` - Current system screenshots/forms

## Material List Database Integration

### Data Structure Analysis

The material list database PDF contains the current parts/materials catalog. This needs to be imported into the `Part` and `SupplierPart` tables.

### Import Process

#### Step 1: Extract Data from PDF

Create a data extraction script: `backend/scripts/import-materials.ts`

```typescript
// Example structure - adjust based on actual PDF content
interface MaterialRow {
  partNumber?: string;
  name: string;
  description?: string;
  category: string;
  supplier?: string;
  supplierPartNumber?: string;
  cost?: number;
  unit?: string;
  isCommon?: boolean;
  isTruckStock?: boolean;
}

// Parse PDF and extract material data
// Use pdf-parse or similar library
```

#### Step 2: Map to Database Schema

Map extracted data to Prisma schema:

```typescript
// Map to Part entity
const part = {
  name: row.name,
  category: row.category || 'uncategorized',
  description: row.description || null,
  defaultUnit: row.unit || 'each',
  isCommon: row.isCommon || false,
  isTruckStock: row.isTruckStock || false,
  metadataJson: {
    originalPartNumber: row.partNumber,
    // ... other metadata
  },
};

// Map to SupplierPart if supplier info exists
if (row.supplier && row.supplierPartNumber) {
  const supplierPart = {
    supplierSku: row.supplierPartNumber,
    lastCost: row.cost || null,
    // Link to supplier by name lookup
  };
}
```

#### Step 3: Handle Categories

Common electrical parts categories (based on industry standards):
- Wire & Cable (NM, THHN, etc.)
- Breakers & Panels
- Devices (switches, receptacles, GFCI, etc.)
- Conduit & Fittings
- Boxes & Covers
- Lighting
- Tools & Supplies
- Connectors & Wire Nuts
- Grounding & Bonding
- Labels & Markers

### Image Analysis Integration

The JPEG images (IMG_7990-7993) likely contain:
- Current job forms
- Customer intake screens
- Material selection interfaces
- Invoice/quote templates

#### OCR and Image Processing

Create service: `backend/src/services/imageProcessing.ts`

```typescript
// For business card OCR (from images)
export async function extractBusinessCardData(imagePath: string) {
  // Use OpenAI Vision API or Tesseract OCR
  // Extract: name, company, address, phone, email
}

// For form data extraction
export async function extractFormData(imagePath: string) {
  // Extract structured data from form images
  // Map to Job, Customer, or Material entities
}
```

## Petroleum Materials Integration

### Data Structure

The `Master Petroleum Materials.xlsx` file contains specialized materials for petroleum and jet fuel storage systems, particularly for GFK airport work.

**Key Features**:
- **35 materials** with supplier information (DSG, BSE)
- **Pricing included** for each item
- **Explosion-proof equipment** (X-PRF rated) for hazardous locations
- **Supplier relationships** already defined

### Import Process

The petroleum materials import script (`backend/scripts/import-petroleum-materials.ts`) handles:

1. **Supplier Creation**: Automatically creates DSG and BSE supplier records
2. **Part Creation**: Creates Part records with full metadata
3. **SupplierPart Linking**: Links parts to suppliers with pricing information

**Usage**:
```bash
ts-node backend/scripts/import-petroleum-materials.ts --dry-run
ts-node backend/scripts/import-petroleum-materials.ts
```

**See**: `service-dep-docs/PETROLEUM_IMPORT_NOTES.md` for detailed notes

## Data Migration Strategy

### Phase 1: Material Database Import

1. **Extract** material data from PDF
2. **Normalize** categories and units
3. **Identify** suppliers from data
4. **Import** into Part and SupplierPart tables
5. **Validate** data integrity

### Phase 1b: Petroleum Materials Import

1. **Import** petroleum materials with supplier information
2. **Create** Supplier records (DSG, BSE)
3. **Link** parts to suppliers with pricing
4. **Tag** materials for easy filtering (petroleum/jet fuel storage)

### Phase 2: Historical Data Import (if available)

If images contain historical job/customer data:

1. **Extract** customer information
2. **Extract** job history
3. **Map** to new schema
4. **Import** with proper relationships
5. **Preserve** original data in metadata fields

### Phase 3: Configuration Import

Extract business rules and configurations:
- Markup percentages
- Minimum charges
- Service call fees
- Common parts lists
- Truck stock items

## Implementation Tasks

### Immediate (Phase 1)

- [ ] Create PDF parsing utility
- [ ] Build material import script
- [ ] Create data validation rules
- [ ] Set up import logging/error handling
- [ ] Test import with sample data

### Short-term (Phase 2-3)

- [ ] Implement OCR service for images
- [ ] Create business card extraction
- [ ] Build form data extraction
- [ ] Create historical data import tools
- [ ] Add data migration dashboard/CLI

## Data Validation Rules

### Parts/Materials
- Name is required
- Category must be from approved list
- Cost must be positive number (if provided)
- Unit must be standard (each, ft, lb, etc.)

### Suppliers
- Name is required
- Must have contact method (email or phone)

### Supplier Parts
- Must link to valid Part
- Must link to valid Supplier
- Supplier SKU is required
- Cost should be validated against historical ranges

## Handling Data Gaps

### Missing Information
- Use `null` for optional fields
- Flag records with missing critical data
- Create admin interface to complete partial records

### Duplicate Detection
- Check for duplicate parts by name + category
- Check for duplicate suppliers by name
- Provide merge/consolidation tools

### Data Quality
- Validate part numbers format
- Check cost reasonableness (flag outliers)
- Verify unit consistency
- Validate category assignments

## Import Script Structure

```
backend/scripts/
  /import/
    material-import.ts      - Main material import
    supplier-import.ts       - Supplier data import
    historical-data-import.ts - Job/customer history
  /utils/
    pdf-parser.ts           - PDF extraction
    image-ocr.ts            - Image OCR processing
    data-validator.ts       - Validation rules
    data-normalizer.ts      - Data cleaning/normalization
```

## Testing Import Process

1. **Dry Run**: Parse and validate without database writes
2. **Sample Import**: Import small subset (10-20 records)
3. **Full Import**: Import all data with rollback capability
4. **Verification**: Compare source data to imported data
5. **Reconciliation**: Handle any discrepancies

## Post-Import Tasks

- Generate import report (success/failure counts)
- Create data quality dashboard
- Set up regular data sync (if source system continues)
- Archive original data files
- Document any data transformations applied

## Notes

- Preserve original data in `metadataJson` fields for audit trail
- Create backup before any bulk import
- Allow manual correction of imported data
- Support incremental imports (add new materials over time)
- Consider data versioning for cost/price changes

