# Development Roadmap – PROPER Management

This roadmap breaks down the development of The Service Department OS into logical phases, building from core infrastructure to advanced features and integrations.

## Phase 1: Foundation & Core Data Model (Weeks 1-2)

**Goal**: Establish a solid database foundation and basic CRUD operations for core entities.

### Objectives
- Set up PostgreSQL database with Prisma ORM
- Implement core data models matching the data model sketch
- Create basic CRUD APIs for essential entities
- Set up development environment and tooling

### Key Deliverables
- Database schema with migrations
- Type-safe data access layer
- Basic API endpoints for Customers, BillingProfiles, Jobs
- Development environment documentation

---

## Phase 2: Customer Intake & Job Management (Weeks 3-4)

**Goal**: Enable complete customer intake workflow with job site and billing information capture.

### Objectives
- Implement customer intake form endpoint
- Support multiple billing profiles per customer
- Create job creation workflow with job site and billing separation
- Add job status management
- Implement intake link generation (SMS-ready)

### Key Deliverables
- `POST /api/intake/job` endpoint
- Customer and billing profile management APIs
- Job creation with full address handling
- Job status workflow (lead → estimating → scheduled → working → complete → invoiced → paid)

---

## Phase 3: Materials & Parts System (Weeks 5-6)

**Goal**: Build the materials tracking system with standard parts database and job materials tracking.

### Objectives
- Create Parts database with categories and metadata
- **Import real material list database from current business tools** (see `service-dep-docs/material_list_database.pdf`)
- Implement Supplier and SupplierPart relationships
- Build "Materials Used" API for jobs
- Support truck stock vs PO source tracking
- Create "Most Used Items" functionality
- Extract and process data from business images (IMG_7990-7993) for reference

### Key Deliverables
- Parts CRUD APIs
- Material database import script and utilities
- PDF parsing and data extraction from material_list_database.pdf
- Supplier management
- `POST /api/jobs/:id/materials` endpoint (enhanced)
- `GET /api/jobs/:id/materials` with source tracking
- Most-used items calculation and caching
- Data validation and quality checks for imported materials

---

## Phase 4: Quoting & Estimating (Weeks 7-8)

**Goal**: Implement AI-powered quoting system that generates quotes from job data, photos, and voice notes.

### Objectives
- Integrate OpenAI API for job interpretation
- Build quote generation engine with markup rules
- Create quote document generation (PDF/HTML)
- Implement quoting rules engine (markups, minimums, service fees)
- Add quote approval workflow

### Key Deliverables
- AI job interpretation service
- Quote calculation engine
- Quote document generation
- `POST /api/jobs/:id/generate-quote` endpoint
- `POST /api/quotes/:id/approve` endpoint

---

## Phase 5: Invoicing System (Weeks 9-10)

**Goal**: Build invoicing system that generates invoices from job materials and labor, with approval workflow.

### Objectives
- Create invoice generation from completed jobs
- Implement invoice line items from materials and labor
- Build invoice approval workflow
- Add invoice status tracking
- Create invoice document generation

### Key Deliverables
- Invoice generation service
- Invoice CRUD APIs
- `POST /api/jobs/:id/generate-invoice` endpoint
- Invoice document generation (PDF/HTML)
- Invoice status management

---

## Phase 6: Purchase Orders & Supplier Management (Weeks 11-12)

**Goal**: Track supplier invoices and purchase orders, linking them to jobs.

### Objectives
- Implement PurchaseOrder entity and APIs
- Create SupplierInvoice tracking
- Link POs and supplier invoices to jobs
- Build supplier payment tracking
- Add supplier invoice matching to job materials

### Key Deliverables
- Purchase Order CRUD APIs
- Supplier Invoice management
- Job-to-PO linking
- Supplier payment status tracking

---

## Phase 7: Supplier Payment Scheduling (Weeks 13-14)

**Goal**: Implement the core cash flow feature - scheduling supplier payments based on customer invoice payments.

### Objectives
- Build payment matching system (customer payments to invoices)
- Create supplier payment scheduling rules engine
- Implement "pay supplier only after customer pays" logic
- Add payment scheduling APIs
- Build cash flow dashboard data endpoints

### Key Deliverables
- Payment matching service
- Supplier payment scheduling engine
- `POST /api/payments/customer` endpoint (payment received)
- `GET /api/payments/supplier/scheduled` endpoint
- Cash flow calculation APIs

---

## Phase 8: Scheduling & Calendar Integration (Weeks 15-16)

**Goal**: Implement job scheduling with calendar sync and conflict detection.

### Objectives
- Build job scheduling APIs
- Integrate Google Calendar API
- Implement conflict detection (personal vs work calendar)
- Add travel time and duration estimation
- Create scheduling dashboard endpoints

### Key Deliverables
- Job scheduling APIs
- Google Calendar two-way sync
- Conflict detection service
- `POST /api/jobs/:id/schedule` endpoint
- Calendar sync status tracking

---

## Phase 9: Compliance & Reminders (Weeks 17-18)

**Goal**: Track licenses, registrations, and compliance items with automated reminders.

### Objectives
- Create ComplianceItem entity and APIs
- Build reminder system with configurable periods
- Implement document attachment support
- Create compliance dashboard
- Add notification system foundation

### Key Deliverables
- Compliance tracking APIs
- Reminder calculation service
- `GET /api/compliance/upcoming` endpoint
- Compliance document storage
- Reminder notification system

---

## Phase 10: Bank Integration (Weeks 19-20)

**Goal**: Connect to bank accounts via Plaid to track payments and enable supplier payments.

### Objectives
- Integrate Plaid API
- Build bank transaction import
- Implement payment matching to invoices
- Create bank account management
- Add cash flow tracking from real bank data

### Key Deliverables
- Plaid integration service
- Bank transaction import
- Payment matching automation
- Bank account management APIs
- Cash flow dashboard with real data

---

## Phase 11: Accounting Integration (Weeks 21-22)

**Goal**: Integrate with QuickBooks Online for financial data sync.

### Objectives
- Integrate QuickBooks Online API
- Build bidirectional sync (optional)
- Create financial export functionality
- Implement chart of accounts mapping
- Add accounting reconciliation tools

### Key Deliverables
- QuickBooks connector
- Financial data export
- Chart of accounts sync
- Reconciliation APIs
- Accounting dashboard integration

---

## Phase 12: Email & Communication (Weeks 23-24)

**Goal**: Enable email sending for quotes, invoices, and customer communication.

### Objectives
- Integrate email service (SendGrid/AWS SES)
- Build email template system
- Implement "send on behalf of" functionality
- Add email approval workflow (AI-drafted emails)
- Create email tracking

### Key Deliverables
- Email service integration
- Email template engine
- `POST /api/emails/send` with approval
- Email tracking and status
- Customer communication history

---

## Phase 13: AI Enhancements & Voice/Image Processing (Weeks 25-26)

**Goal**: Enhance AI capabilities for voice notes, image OCR, and business card processing.

### Objectives
- Implement voice note transcription (OpenAI Whisper)
- Build image OCR for business cards and documents
- Enhance job interpretation from photos
- Add material list extraction from photos
- Create AI-powered job notes generation

### Key Deliverables
- Voice transcription service
- OCR service for business cards
- Image analysis for job photos
- AI job notes generation
- Business card data extraction API

---

## Phase 14: Mobile API Optimization & Security (Weeks 27-28)

**Goal**: Optimize APIs for mobile use, add authentication, and improve performance.

### Objectives
- Implement API authentication (API keys initially)
- Add rate limiting
- Optimize API responses for mobile
- Implement caching where appropriate
- Add API versioning
- Create mobile-specific endpoints

### Key Deliverables
- Authentication system
- Rate limiting middleware
- Mobile-optimized response formats
- API documentation
- Performance optimizations

---

## Phase 15: Testing, Documentation & Deployment (Weeks 29-30)

**Goal**: Comprehensive testing, documentation, and production deployment setup.

### Objectives
- Write unit tests for core services
- Add integration tests for APIs
- Create API documentation (OpenAPI/Swagger)
- Set up production deployment (Docker)
- Configure environment management
- Add monitoring and logging

### Key Deliverables
- Test suite (unit + integration)
- API documentation
- Docker deployment configuration
- Production environment setup
- Monitoring and logging system
- User documentation

---

## Future Considerations (Post-MVP)

- Multi-tenant support for scaling to other contractors
- Advanced inventory management with reorder points
- Time tracking for crew members
- Advanced reporting and analytics
- Mobile app development (separate repo)
- Apple Watch app development
- Local LLM hosting on FS-Dev/Mac Studio
- Advanced AI features (predictive scheduling, material optimization)

---

## Development Principles

1. **Mobile-First APIs**: All endpoints should be designed with mobile consumption in mind
2. **Type Safety**: Leverage TypeScript throughout for compile-time safety
3. **Data Auditability**: Track who changed what and when
4. **Approval Workflows**: Critical actions (invoices, payments, emails) require explicit approval
5. **Self-Hostable**: Architecture should support deployment on FS-Dev or Mac mini
6. **Incremental Value**: Each phase should deliver working, testable functionality

---

## Risk Mitigation

- **Database Schema Changes**: Use Prisma migrations for version control
- **API Breaking Changes**: Implement versioning early (e.g., `/api/v1/`)
- **Integration Failures**: Make integrations optional where possible (e.g., QuickBooks)
- **AI Costs**: Monitor OpenAI API usage and plan for local LLM migration
- **Data Loss**: Implement regular backups and audit trails

