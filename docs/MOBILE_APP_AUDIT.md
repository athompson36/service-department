# Mobile App Feature Audit

## Overview
This document identifies incomplete or missing features in the mobile app compared to backend capabilities and Rod's vision requirements.

## ✅ Fully Implemented Features

1. **Authentication** - Login with API key
2. **Jobs Management** - List, create, view, delete jobs
3. **Customers Management** - List, create, view, edit, delete customers
4. **Quotes** - List, generate, view, approve, send, accept, reject, view documents
5. **Invoices** - List, generate, view, approve, mark paid, void, view documents
6. **Materials/Parts** - List, search, filter, add to jobs, create new parts
7. **Suppliers** - List, view, supplier parts catalog
8. **Purchase Orders** - Create PO from supplier parts
9. **Scheduling** - Schedule jobs, view upcoming, conflict detection
10. **Intake Form** - Customer intake with file uploads
11. **File Sharing** - Upload files from intake, view files on jobs
12. **Approvals** - View and approve pending quotes/invoices (admin)
13. **Local Storage** - Offline support with sync queue

## ⚠️ Partially Implemented Features

### 1. Edit Job/Customer
- **Status**: Screens exist but need verification
- **Issue**: `CreateJobScreen` and `CreateCustomerScreen` are reused for editing but may not properly load existing data
- **Action**: Verify edit mode works correctly, ensure data pre-population

### 2. Email Sending
- **Status**: Backend email service exists, mobile has "Send" buttons but no email UI
- **Issue**: `sendQuote()` and `sendInvoice()` exist but don't create email drafts or show email preview
- **Action**: Add email draft creation, preview, and sending UI

### 3. Calendar Views
- **Status**: Backend has day/week/month views, mobile only shows list
- **Issue**: `ScheduleScreen` only displays list view, not calendar views
- **Action**: Add day/week/month calendar view options

### 4. File Upload
- **Status**: Works from intake form, not from job detail
- **Issue**: Can't upload files directly from job detail screen
- **Action**: Add file upload button to job detail screen

### 5. SMS Sending
- **Status**: Intake link generation works, but no actual SMS sending
- **Issue**: `GenerateIntakeLinkScreen` generates link but relies on manual sharing
- **Action**: Integrate Twilio or SendGrid SMS API

## ❌ Missing Features (Backend Exists)

### 1. Purchase Order Management
- **Backend**: Full CRUD, status management (issue/receive/cancel)
- **Mobile**: Only create screen exists
- **Missing**:
  - Purchase order list screen
  - Purchase order detail screen
  - Edit purchase order
  - Issue/receive/cancel actions

### 2. Supplier Invoice Management
- **Backend**: Full CRUD, payment scheduling, matching to POs
- **Mobile**: No screens exist
- **Missing**:
  - Supplier invoice list screen
  - Supplier invoice detail screen
  - Create supplier invoice
  - Payment scheduling UI
  - Link to purchase orders

### 3. Payment Management
- **Backend**: Payment scheduling, matching to invoices
- **Mobile**: No screens exist
- **Missing**:
  - Payment schedule view
  - Schedule payment screen
  - Payment history
  - Link payments to customer invoices

### 4. Compliance Management
- **Backend**: Compliance items, reminders, deadlines
- **Mobile**: No screens exist
- **Missing**:
  - Compliance items list
  - Compliance item detail
  - Reminder notifications
  - Deadline tracking

### 5. Bank Account Integration
- **Backend**: Plaid integration, transaction sync, matching
- **Mobile**: No screens exist
- **Missing**:
  - Connect bank account (Plaid Link)
  - View bank accounts
  - View transactions
  - Match transactions to invoices
  - Bank account settings

### 6. QuickBooks Integration
- **Backend**: QuickBooks sync, invoice/quote export
- **Mobile**: No screens exist
- **Missing**:
  - QuickBooks connection status
  - Manual sync trigger
  - Sync status for invoices/quotes
  - Error handling UI

### 7. Billing Profile Management
- **Backend**: Multiple billing profiles per customer
- **Mobile**: No dedicated screen
- **Missing**:
  - View all billing profiles for customer
  - Create/edit billing profiles
  - Set default billing profile
  - Business card OCR UI

### 8. Email Management
- **Backend**: Email drafts, templates, approval workflow
- **Mobile**: No screens exist
- **Missing**:
  - Email drafts list
  - Email preview/edit
  - Email templates
  - Email approval workflow

## ❌ Missing Features (Rod's Vision)

### 1. Job Walkthrough Mode
- **Vision**: Voice-driven site walkthrough with photos, hands-free operation
- **Backend**: Transcription and image analysis APIs exist
- **Mobile**: No integrated walkthrough mode
- **Missing**:
  - Continuous voice recording
  - Photo capture with voice notes
  - Automatic scope/materials extraction
  - Apple Watch integration
  - Hands-free operation

### 2. Pricing Profiles
- **Vision**: Residential, Commercial, Petroleum profiles with different rules
- **Backend**: Not implemented
- **Mobile**: Not implemented
- **Missing**:
  - Pricing profile model
  - Profile selection on jobs
  - Profile-specific pricing rules
  - Admin profile management

### 3. Down Payments & Progress Payments
- **Vision**: Track down payments on quotes, progress payments on invoices
- **Backend**: Not implemented
- **Mobile**: Not implemented
- **Missing**:
  - Down payment fields on quotes
  - Progress payment tracking on invoices
  - Payment threshold/percentage controls
  - Payment gating logic

### 4. Payment Gating for Scheduling
- **Vision**: Block scheduling if down payment not received
- **Backend**: Not implemented
- **Mobile**: Not implemented
- **Missing**:
  - Payment status check before scheduling
  - Validation in schedule endpoint
  - UI warning if payment required

### 5. Crew Management
- **Vision**: Assign jobs to crew members, track availability
- **Backend**: Not implemented
- **Mobile**: Not implemented
- **Missing**:
  - Crew member model
  - Job assignment to crew
  - Crew availability tracking
  - Crew calendar view

### 6. Soft Inventory Tracking
- **Vision**: Track truck/shop inventory based on usage patterns (warnings, not hard stops)
- **Backend**: Not implemented
- **Mobile**: Not implemented
- **Missing**:
  - Inventory quantity tracking
  - Usage pattern analysis
  - Low stock warnings
  - Soft inventory model

### 7. Billing Email Enforcement
- **Vision**: Require billing email before quote/invoice generation
- **Backend**: Partially implemented (validation exists but not enforced)
- **Mobile**: No validation UI
- **Missing**:
  - Validation in quote/invoice generation
  - UI warning if billing email missing
  - Block generation without email

## 🔧 Technical Improvements Needed

### 1. Copy Link Functionality
- **Issue**: `GenerateIntakeLinkScreen` has placeholder for copy
- **Action**: Install `@react-native-clipboard/clipboard` and implement

### 2. Document Generation
- **Issue**: Documents open in browser, not in-app
- **Action**: Add in-app PDF viewer or generate documents locally

### 3. Voice Transcription UI
- **Issue**: Backend API exists but no mobile UI
- **Action**: Add voice recording UI with transcription display

### 4. Image Analysis UI
- **Issue**: Backend API exists but no mobile UI
- **Action**: Add photo upload UI with AI analysis results

### 5. Email Preview/Templates
- **Issue**: Backend supports email drafts but no mobile UI
- **Action**: Add email preview/edit screen before sending

## Priority Recommendations

### High Priority (Core Functionality)
1. **Email sending UI** - Critical for quote/invoice workflow
2. **Edit Job/Customer** - Verify and fix edit functionality
3. **File upload from job detail** - Complete file sharing feature
4. **Purchase Order management** - Full PO lifecycle in mobile
5. **Billing email enforcement** - Core requirement from Rod

### Medium Priority (Important Features)
6. **SMS sending integration** - Complete intake link workflow
7. **Calendar views** - Better scheduling visualization
8. **Supplier invoice management** - Complete supplier workflow
9. **Payment scheduling** - Cash flow management
10. **Billing profile management** - Multiple profiles per customer

### Lower Priority (Nice to Have)
11. **Compliance reminders** - Important but not critical
12. **Bank account integration** - Advanced feature
13. **QuickBooks integration** - Advanced feature
14. **Job walkthrough mode** - Future enhancement
15. **Pricing profiles** - Future enhancement

## Summary Statistics

- **Fully Implemented**: 13 features
- **Partially Implemented**: 5 features
- **Missing (Backend Exists)**: 8 features
- **Missing (Rod's Vision)**: 7 features
- **Technical Improvements**: 5 items

**Total Incomplete Features**: 25









