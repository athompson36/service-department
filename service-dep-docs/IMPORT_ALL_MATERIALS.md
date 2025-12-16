# Import All Materials to Database

This guide explains how to import all materials from the CSV and JSON files into the database.

## Files to Import

1. **material_list_parsed.csv** - General electrical materials (95 items)
2. **material_list_parsed.json** - Same materials in JSON format
3. **petroleum_materials_parsed.json** - Petroleum/jet fuel storage materials (32 items)
4. **IMG_7990.jpeg, IMG_7991.jpeg, IMG_7992.jpeg, IMG_7993.jpeg** - Scanned material lists (already parsed into CSV/JSON)

## Import Methods

### Method 1: Via API (Recommended)

If your backend is running, use the API import script:

```bash
cd backend
ADMIN_API_KEY=your_admin_api_key ts-node scripts/import-materials-via-api.ts
```

Or use the simplified script:

```bash
cd backend
ADMIN_API_KEY=your_admin_api_key ts-node scripts/import-all-materials-simple.ts --api
```

### Method 2: Direct Database Import

If you have DATABASE_URL set:

```bash
cd backend
DATABASE_URL=postgresql://user:pass@host:port/db ts-node scripts/import-materials.ts --file ../service-dep-docs/material_list_from_csv.json
DATABASE_URL=postgresql://user:pass@host:port/db ts-node scripts/import-petroleum-materials.ts
```

### Method 3: Via Docker

If running in Docker:

```bash
docker-compose exec backend npx ts-node scripts/import-materials.ts --file ../service-dep-docs/material_list_from_csv.json
docker-compose exec backend npx ts-node scripts/import-petroleum-materials.ts
```

## Getting Your API Key

1. Log into the admin app
2. Go to Settings
3. Your API key is stored in localStorage (check browser DevTools)
4. Or create a new employee - the API key will be shown when created

## What Gets Imported

### CSV Materials (material_list_from_csv.json)
- 95 general electrical materials
- Categories: Boxes, Conduit, Connectors, Covers, Fittings
- Includes item numbers, descriptions, categories, units

### Petroleum Materials (petroleum_materials_parsed.json)
- 32 petroleum/jet fuel storage materials
- Creates Supplier records (DSG, BSE)
- Creates Part records
- Creates SupplierPart relationships with pricing

### Existing JSON (material_list_parsed.json)
- Additional materials if different from CSV

## Verification

After importing, check the Materials page in the admin app to verify all materials are present.

## Notes

- Duplicate items (same part number) will be skipped
- The scripts check for existing parts before creating new ones
- Petroleum materials include supplier relationships and pricing
- All materials are marked as `isCommon: false` and `isTruckStock: false` by default

