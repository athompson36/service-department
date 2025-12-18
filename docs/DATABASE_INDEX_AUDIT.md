================================================================================
DATABASE INDEXING AUDIT REPORT
================================================================================


📊 Model: Customer
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] search: name
     Reason: Used in search queries
  🟡 [MEDIUM] search: phone
     Reason: Used in search queries

📊 Model: BillingProfile
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting

📊 Model: Job
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: status
     Reason: Commonly used in WHERE clauses
  🔴 [HIGH] filter: calendarSyncStatus
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] composite: status, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: Part
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] search: name
     Reason: Used in search queries

📊 Model: Supplier
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] search: name
     Reason: Used in search queries

📊 Model: SupplierPart
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting

📊 Model: JobMaterial
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting

📊 Model: PurchaseOrder
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: status
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] composite: status, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: SupplierInvoice
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: status
     Reason: Commonly used in WHERE clauses
  🔴 [HIGH] filter: quickbooksSyncStatus
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] search: invoiceNumber
     Reason: Used in search queries
  🟡 [MEDIUM] composite: status, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: Quote
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: status
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] composite: status, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: Invoice
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: status
     Reason: Commonly used in WHERE clauses
  🔴 [HIGH] filter: quickbooksSyncStatus
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] composite: status, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: BankAccount
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: accountType
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] search: name
     Reason: Used in search queries
  🟡 [MEDIUM] search: nickname
     Reason: Used in search queries
  🟡 [MEDIUM] composite: accountType, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: BankTransaction
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting

📊 Model: ComplianceItem
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting

📊 Model: Email
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: templateType
     Reason: Commonly used in WHERE clauses
  🔴 [HIGH] filter: status
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] composite: templateType, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: ApiKey
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] search: name
     Reason: Used in search queries

📊 Model: User
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: payType
     Reason: Commonly used in WHERE clauses
  🔴 [HIGH] filter: quickbooksSyncStatus
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] search: name
     Reason: Used in search queries
  🟡 [MEDIUM] search: phone
     Reason: Used in search queries
  🟡 [MEDIUM] composite: payType, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: JobFile
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: mimeType
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] composite: mimeType, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: EmployeeLicense
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: licenseType
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] search: licenseNumber
     Reason: Used in search queries
  🟡 [MEDIUM] composite: licenseType, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: TimeCard
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting

📊 Model: JobAssignment
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting

📊 Model: Receipt
--------------------------------------------------------------------------------
  🔴 [HIGH] filter: mimeType
     Reason: Commonly used in WHERE clauses
  🔴 [HIGH] filter: Status
     Reason: Commonly used in WHERE clauses
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] composite: mimeType, createdAt
     Reason: Common query pattern: filter by status, sort by date

📊 Model: CostSavings
--------------------------------------------------------------------------------
  🟡 [MEDIUM] sort: createdAt
     Reason: Commonly used for sorting
  🟡 [MEDIUM] sort: updatedAt
     Reason: Commonly used for sorting

================================================================================
SUMMARY
================================================================================
Total Recommendations: 84
High Priority: 17
Medium Priority: 67

================================================================================
RECOMMENDED MIGRATION SQL
================================================================================

-- Add the following indexes to improve query performance:

CREATE INDEX IF NOT EXISTS idx_customer_created_at ON "customer" (created_at);
CREATE INDEX IF NOT EXISTS idx_customer_updated_at ON "customer" (updated_at);
CREATE INDEX IF NOT EXISTS idx_customer_name ON "customer" (name);
CREATE INDEX IF NOT EXISTS idx_customer_phone ON "customer" (phone);
CREATE INDEX IF NOT EXISTS idx_billing_profile_created_at ON "billing_profile" (created_at);
CREATE INDEX IF NOT EXISTS idx_billing_profile_updated_at ON "billing_profile" (updated_at);
CREATE INDEX IF NOT EXISTS idx_job_status ON "job" (status);
CREATE INDEX IF NOT EXISTS idx_job_calendar_sync_status ON "job" (calendar_sync_status);
CREATE INDEX IF NOT EXISTS idx_job_created_at ON "job" (created_at);
CREATE INDEX IF NOT EXISTS idx_job_updated_at ON "job" (updated_at);
CREATE INDEX IF NOT EXISTS idx_job_status_created_at ON "job" (status, created_at);
CREATE INDEX IF NOT EXISTS idx_part_created_at ON "part" (created_at);
CREATE INDEX IF NOT EXISTS idx_part_updated_at ON "part" (updated_at);
CREATE INDEX IF NOT EXISTS idx_part_name ON "part" (name);
CREATE INDEX IF NOT EXISTS idx_supplier_created_at ON "supplier" (created_at);
CREATE INDEX IF NOT EXISTS idx_supplier_updated_at ON "supplier" (updated_at);
CREATE INDEX IF NOT EXISTS idx_supplier_name ON "supplier" (name);
CREATE INDEX IF NOT EXISTS idx_supplier_part_created_at ON "supplier_part" (created_at);
CREATE INDEX IF NOT EXISTS idx_supplier_part_updated_at ON "supplier_part" (updated_at);
CREATE INDEX IF NOT EXISTS idx_job_material_created_at ON "job_material" (created_at);
CREATE INDEX IF NOT EXISTS idx_job_material_updated_at ON "job_material" (updated_at);
CREATE INDEX IF NOT EXISTS idx_purchase_order_status ON "purchase_order" (status);
CREATE INDEX IF NOT EXISTS idx_purchase_order_created_at ON "purchase_order" (created_at);
CREATE INDEX IF NOT EXISTS idx_purchase_order_updated_at ON "purchase_order" (updated_at);
CREATE INDEX IF NOT EXISTS idx_purchase_order_status_created_at ON "purchase_order" (status, created_at);
CREATE INDEX IF NOT EXISTS idx_supplier_invoice_status ON "supplier_invoice" (status);
CREATE INDEX IF NOT EXISTS idx_supplier_invoice_quickbooks_sync_status ON "supplier_invoice" (quickbooks_sync_status);
CREATE INDEX IF NOT EXISTS idx_supplier_invoice_created_at ON "supplier_invoice" (created_at);
CREATE INDEX IF NOT EXISTS idx_supplier_invoice_updated_at ON "supplier_invoice" (updated_at);
CREATE INDEX IF NOT EXISTS idx_supplier_invoice_invoice_number ON "supplier_invoice" (invoice_number);
CREATE INDEX IF NOT EXISTS idx_supplier_invoice_status_created_at ON "supplier_invoice" (status, created_at);
CREATE INDEX IF NOT EXISTS idx_quote_status ON "quote" (status);
CREATE INDEX IF NOT EXISTS idx_quote_created_at ON "quote" (created_at);
CREATE INDEX IF NOT EXISTS idx_quote_updated_at ON "quote" (updated_at);
CREATE INDEX IF NOT EXISTS idx_quote_status_created_at ON "quote" (status, created_at);
CREATE INDEX IF NOT EXISTS idx_invoice_status ON "invoice" (status);
CREATE INDEX IF NOT EXISTS idx_invoice_quickbooks_sync_status ON "invoice" (quickbooks_sync_status);
CREATE INDEX IF NOT EXISTS idx_invoice_created_at ON "invoice" (created_at);
CREATE INDEX IF NOT EXISTS idx_invoice_updated_at ON "invoice" (updated_at);
CREATE INDEX IF NOT EXISTS idx_invoice_status_created_at ON "invoice" (status, created_at);
CREATE INDEX IF NOT EXISTS idx_bank_account_account_type ON "bank_account" (account_type);
CREATE INDEX IF NOT EXISTS idx_bank_account_created_at ON "bank_account" (created_at);
CREATE INDEX IF NOT EXISTS idx_bank_account_updated_at ON "bank_account" (updated_at);
CREATE INDEX IF NOT EXISTS idx_bank_account_name ON "bank_account" (name);
CREATE INDEX IF NOT EXISTS idx_bank_account_nickname ON "bank_account" (nickname);
CREATE INDEX IF NOT EXISTS idx_bank_account_account_type_created_at ON "bank_account" (account_type, created_at);
CREATE INDEX IF NOT EXISTS idx_bank_transaction_created_at ON "bank_transaction" (created_at);
CREATE INDEX IF NOT EXISTS idx_bank_transaction_updated_at ON "bank_transaction" (updated_at);
CREATE INDEX IF NOT EXISTS idx_compliance_item_created_at ON "compliance_item" (created_at);
CREATE INDEX IF NOT EXISTS idx_compliance_item_updated_at ON "compliance_item" (updated_at);
CREATE INDEX IF NOT EXISTS idx_email_template_type ON "email" (template_type);
CREATE INDEX IF NOT EXISTS idx_email_status ON "email" (status);
CREATE INDEX IF NOT EXISTS idx_email_created_at ON "email" (created_at);
CREATE INDEX IF NOT EXISTS idx_email_updated_at ON "email" (updated_at);
CREATE INDEX IF NOT EXISTS idx_email_template_type_created_at ON "email" (template_type, created_at);
CREATE INDEX IF NOT EXISTS idx_api_key_created_at ON "api_key" (created_at);
CREATE INDEX IF NOT EXISTS idx_api_key_updated_at ON "api_key" (updated_at);
CREATE INDEX IF NOT EXISTS idx_api_key_name ON "api_key" (name);
CREATE INDEX IF NOT EXISTS idx_user_pay_type ON "user" (pay_type);
CREATE INDEX IF NOT EXISTS idx_user_quickbooks_sync_status ON "user" (quickbooks_sync_status);
CREATE INDEX IF NOT EXISTS idx_user_created_at ON "user" (created_at);
CREATE INDEX IF NOT EXISTS idx_user_updated_at ON "user" (updated_at);
CREATE INDEX IF NOT EXISTS idx_user_name ON "user" (name);
CREATE INDEX IF NOT EXISTS idx_user_phone ON "user" (phone);
CREATE INDEX IF NOT EXISTS idx_user_pay_type_created_at ON "user" (pay_type, created_at);
CREATE INDEX IF NOT EXISTS idx_job_file_mime_type ON "job_file" (mime_type);
CREATE INDEX IF NOT EXISTS idx_job_file_created_at ON "job_file" (created_at);
CREATE INDEX IF NOT EXISTS idx_job_file_updated_at ON "job_file" (updated_at);
CREATE INDEX IF NOT EXISTS idx_job_file_mime_type_created_at ON "job_file" (mime_type, created_at);
CREATE INDEX IF NOT EXISTS idx_employee_license_license_type ON "employee_license" (license_type);
CREATE INDEX IF NOT EXISTS idx_employee_license_created_at ON "employee_license" (created_at);
CREATE INDEX IF NOT EXISTS idx_employee_license_updated_at ON "employee_license" (updated_at);
CREATE INDEX IF NOT EXISTS idx_employee_license_license_number ON "employee_license" (license_number);
CREATE INDEX IF NOT EXISTS idx_employee_license_license_type_created_at ON "employee_license" (license_type, created_at);
CREATE INDEX IF NOT EXISTS idx_time_card_created_at ON "time_card" (created_at);
CREATE INDEX IF NOT EXISTS idx_time_card_updated_at ON "time_card" (updated_at);
CREATE INDEX IF NOT EXISTS idx_job_assignment_created_at ON "job_assignment" (created_at);
CREATE INDEX IF NOT EXISTS idx_job_assignment_updated_at ON "job_assignment" (updated_at);
CREATE INDEX IF NOT EXISTS idx_receipt_mime_type ON "receipt" (mime_type);
CREATE INDEX IF NOT EXISTS idx_receipt__status ON "receipt" (_status);
CREATE INDEX IF NOT EXISTS idx_receipt_updated_at ON "receipt" (updated_at);
CREATE INDEX IF NOT EXISTS idx_receipt_mime_type_created_at ON "receipt" (mime_type, created_at);
CREATE INDEX IF NOT EXISTS idx_cost_savings_created_at ON "cost_savings" (created_at);
CREATE INDEX IF NOT EXISTS idx_cost_savings_updated_at ON "cost_savings" (updated_at);

================================================================================
