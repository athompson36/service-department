# Single-Line Pricing Implementation

## Overview

This feature implements Rod's vision: **"Single-line pricing only. Quotes and invoices show 'Completed Project Cost' with no labor or material breakdowns."**

## How It Works

### Default Behavior
- All new quotes and invoices default to **single-line pricing** (`showLineItems: false`)
- Customer-facing documents show only:
  - **"Completed Project Cost"** in large, prominent text
  - The total amount
  - No line items, no labor breakdown, no material breakdown

### Internal/Admin Use
- Admins can toggle `showLineItems: true` to see detailed breakdowns
- Detailed breakdowns include:
  - Individual line items (materials, labor, etc.)
  - Material markup
  - Service fees
  - Minimum charges
  - Tax breakdown

## Database Schema

### Quote Model
```prisma
showLineItems Boolean @default(false) @map("show_line_items")
```

### Invoice Model
```prisma
showLineItems Boolean @default(false) @map("show_line_items")
```

## API Usage

### Generate Quote (defaults to single-line)
```bash
POST /api/jobs/:id/generate-quote
```

The quote will be created with `showLineItems: false` by default.

### Generate Invoice (defaults to single-line)
```bash
POST /api/jobs/:id/generate-invoice
```

The invoice will be created with `showLineItems: false` by default.

### Toggle Line Items Visibility (Admin)
```bash
PUT /api/quotes/:id
{
  "showLineItems": true  // Show detailed breakdown
}

PUT /api/invoices/:id
{
  "showLineItems": true  // Show detailed breakdown
}
```

### View Document
```bash
GET /api/quotes/:id/document?format=pdf
GET /api/invoices/:id/document?format=pdf
```

The document will render based on the `showLineItems` value:
- `false`: Single-line "Completed Project Cost"
- `true`: Detailed line items table

## Document Rendering

### Single-Line View (`showLineItems: false`)
```
┌─────────────────────────────────┐
│   COMPLETED PROJECT COST        │
│                                 │
│         $1,234.56               │
│                                 │
│      (Includes tax)             │
└─────────────────────────────────┘

Detailed breakdown available upon request
```

### Detailed View (`showLineItems: true`)
```
┌─────────────────────────────────────────┐
│ Description    Qty  Unit Price  Total   │
├─────────────────────────────────────────┤
│ Wire 12 AWG    100  $0.50      $50.00  │
│ Conduit 1/2"    50   $2.00      $100.00 │
│ Labor           8    $125.00   $1,000.00│
│ Service Fee              $150.00        │
├─────────────────────────────────────────┤
│ Subtotal                    $1,300.00   │
│ Tax (8.5%)                   $110.50    │
│ Total                       $1,410.50   │
└─────────────────────────────────────────┘
```

## Migration

The migration adds the `show_line_items` column to both `quotes` and `invoices` tables with a default value of `false`.

Existing quotes/invoices will default to single-line pricing (backward compatible).

## Benefits

1. **Aligns with Rod's Vision**: Customer-facing documents show only the total cost
2. **Cleaner Presentation**: No confusing breakdowns for customers
3. **Internal Flexibility**: Admins can still view detailed breakdowns when needed
4. **Backward Compatible**: Existing documents default to single-line

## Future Enhancements

- Add admin UI toggle in mobile app
- Add per-customer preference for line item visibility
- Add pricing profile setting to control default behavior










