# Data Model Sketch

This is a first-pass conceptual model. Implementation details (naming, relations, migrations) should
be handled via Prisma/Knex in the backend.

## Entities

### Customer

- `id`
- `name`
- `phone`
- `primary_email`
- `notes`
- `created_at`
- `updated_at`

Relationships:

- Has many `billing_profiles`
- Has many `jobs`

### BillingProfile

Represents a specific billing identity for a customer (e.g. GC office vs on-site contact).

- `id`
- `customer_id` (FK)
- `label` ("Main Office", "Accounting", etc.)
- `billing_name`
- `billing_address_line1`
- `billing_address_line2`
- `city`
- `state`
- `postal_code`
- `country`
- `billing_email`
- `billing_phone`
- `business_card_image_url` (optional)
- `ocr_json` (raw OCR extraction for auditing)
- `is_default`
- `created_at`
- `updated_at`

### Job

- `id`
- `job_number` (e.g. "24-066")
- `customer_id`
- `billing_profile_id`
- `contact_name`
- `contact_phone`
- `contact_email`
- `job_site_address_line1`
- `job_site_address_line2`
- `city`
- `state`
- `postal_code`
- `country`
- `status` (lead, estimating, scheduled, working, complete, invoiced, paid, etc.)
- `tsd_rep_user_id`
- `scheduled_for` (datetime)
- `notes`
- `created_at`
- `updated_at`

Relationships:

- Has many `job_materials`
- Has many `time_entries`
- Has one `quote`
- Has many `invoices`
- Links to `purchase_orders`

### Part (Standard Part)

- `id`
- `name`
- `part_number` (optional, original part number from source system)
- `category`
- `description`
- `default_unit` (e.g. "each", "ft", "lb", "roll")
- `is_common` (bool)
- `is_truck_stock` (bool)
- `metadata_json` (e.g. manufacturer, voltage rating, wire gauge, amperage, color, size, original_source_data)
- `import_source` (optional, e.g. "material_list_database.pdf", "manual", "supplier_api")
- `imported_at` (optional, timestamp of import)
- `created_at`
- `updated_at`

**Note**: The `metadata_json` field should store original data from the material list database PDF to preserve audit trail and enable data reconciliation.

### Supplier

- `id`
- `name`
- `contact_email`
- `contact_phone`
- `api_config_json`
- `created_at`
- `updated_at`

### SupplierPart

Maps a Part to a specific supplier and SKU.

- `id`
- `part_id` (FK)
- `supplier_id` (FK)
- `supplier_sku` (supplier's part number/SKU)
- `supplier_description` (optional, supplier's description if different)
- `last_cost`
- `last_cost_updated_at`
- `pricing_json` (optional tiers, quantity breaks, etc.)
- `is_active` (bool, for discontinued parts)
- `import_source` (optional, track where this mapping came from)
- `created_at`
- `updated_at`

**Note**: A single Part can have multiple SupplierPart records (one per supplier).

### JobMaterial

Represents materials used on a job.

- `id`
- `job_id`
- `part_id`
- `quantity`
- `unit_cost`
- `unit_price`
- `source_type` ("truck_stock", "po", "mixed")
- `source_details_json` (e.g. breakdown of truck vs PO quantities)
- `created_at`
- `updated_at`

### PurchaseOrder

- `id`
- `po_number`
- `supplier_id`
- `job_id` (optional, can be null for stock orders)
- `status`
- `issued_at`
- `expected_at`
- `received_at`
- `total_cost`
- `created_at`
- `updated_at`

### SupplierInvoice

- `id`
- `supplier_id`
- `po_id` (optional)
- `invoice_number`
- `amount`
- `due_date`
- `status` ("unpaid", "scheduled", "paid")
- `link_to_bank_transaction_id` (optional)
- `created_at`
- `updated_at`

### Invoice (Customer)

- `id`
- `job_id`
- `billing_profile_id`
- `invoice_number`
- `status` ("draft", "sent", "paid", "void")
- `issued_at`
- `due_date`
- `paid_at`
- `subtotal`
- `tax`
- `total`
- `line_items_json` (or normalized line-items table)
- `payment_links_json`
- `created_at`
- `updated_at`

### BankTransaction (Abstract)

- `id`
- `external_id` (from Plaid/bank API)
- `account_id`
- `amount`
- `type` ("credit", "debit")
- `posted_at`
- `description`
- `matched_invoice_id` (optional)
- `matched_supplier_invoice_id` (optional)
- `created_at`
- `updated_at`

### ComplianceItem

Tracks licenses, registrations, etc.

- `id`
- `type` ("master_license", "vehicle_registration", etc.)
- `entity_name` (who/what it belongs to)
- `identifier` (license number, VIN, etc.)
- `expires_on`
- `reminder_days_before` (array or config)
- `attachments_json`
- `notes`
- `created_at`
- `updated_at`
