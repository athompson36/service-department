# Rod's Vision Alignment Check

Based on Rod's progress update document, here's how our implementation aligns with his vision:

## ✅ ALIGNED Features

### 1. Customer Intake
- ✅ **SMS Intake Link**: Implemented (`/api/intake/generate-link`)
- ✅ **Billing Profile Creation**: Implemented with address validation
- ⚠️ **Billing Email Enforcement**: Partially implemented - validates billing address but needs explicit email requirement check before quote/invoice generation

### 2. Materials Used Tracking
- ✅ **One-handed Field Entry**: Mobile app supports this
- ✅ **Pinned Common Parts**: "Most-used parts" endpoint implemented
- ✅ **Searchable Database**: Parts search implemented
- ✅ **Mixed-source Handling**: Supports TRUCK_STOCK, PURCHASE_ORDER, OTHER

### 3. Quote Generation
- ✅ **Deterministic Pricing Engine**: Implemented with configurable rules
- ✅ **Admin-defined Rules**: Material markup, service fee, minimum charge all configurable
- ✅ **AI Assists Wording**: AI interpretation stored in `aiInterpretationJson` (wording only, not pricing)

### 4. Admin Controls
- ✅ **All dollar amounts editable**: Quote config allows customization
- ✅ **Rule changes logged**: Changes tracked via timestamps
- ✅ **Internal cost details preserved**: Line items stored in JSON for accounting

## ❌ MISSING or MISALIGNED Features

### 1. **CRITICAL: Single-Line Pricing Presentation**
**Rod's Vision**: "Single-line pricing only. Quotes and invoices show 'Completed Project Cost' with no labor or material breakdowns."

**Current Implementation**: Documents show detailed line items with material breakdowns.

**Action Required**: 
- Add `showLineItems: boolean` flag to Quote/Invoice models
- Update document generation to show only total when `showLineItems = false`
- Default to single-line for customer-facing documents
- Keep detailed breakdowns for internal/admin use only

### 2. **Job Walkthrough Mode**
**Rod's Vision**: "Voice-driven site walkthrough capturing scope, photos, and notes hands-free. Converts speech into structured scope and materials."

**Current Implementation**: 
- ✅ Voice transcription API exists (`/api/transcription/audio`)
- ✅ Image analysis exists (`/api/transcription/images/analyze`)
- ❌ No integrated "walkthrough mode" that combines voice + photos + hands-free operation
- ❌ No automatic conversion to structured scope/materials

**Action Required**: Create a "Job Walkthrough" feature that:
- Records voice continuously
- Captures photos with voice notes
- Automatically structures scope and materials
- Works hands-free (Apple Watch integration)

### 3. **Billing Email Enforcement**
**Rod's Vision**: "No quote or invoice can proceed without complete billing info" (including email).

**Current Implementation**: 
- ✅ Billing address validation exists
- ⚠️ Billing email not explicitly required before quote/invoice generation

**Action Required**: 
- Add `billingEmail` as required field in intake validation
- Block quote/invoice generation if `billingProfile.billingEmail` is missing
- Add validation in quote/invoice generation endpoints

### 4. **Pricing Profiles**
**Rod's Vision**: "Rule-based pricing profiles (Residential, Commercial, Petroleum/Hazardous) controlling pricing, payment, and risk behavior."

**Current Implementation**: 
- ✅ Single default pricing config exists
- ❌ No pricing profile system
- ❌ No profile-based rules for different job types

**Action Required**: 
- Create `PricingProfile` model (Residential, Commercial, Petroleum)
- Link jobs to pricing profiles
- Apply profile-specific rules to quotes/invoices
- Allow admin to modify profiles

### 5. **Down Payments & Progress Payments**
**Rod's Vision**: "Down payments and progress payments supported with admin-controlled thresholds and percentages."

**Current Implementation**: 
- ✅ Payment recording exists
- ❌ No down payment tracking
- ❌ No progress payment thresholds
- ❌ No admin-controlled payment rules

**Action Required**: 
- Add `downPaymentAmount`, `downPaymentPercent` to Quote model
- Add progress payment tracking to Invoice model
- Create payment threshold/percentage admin controls
- Implement payment gating logic

### 6. **Soft-Tracked Inventory**
**Rod's Vision**: "Soft-tracked truck and shop inventory based on real usage patterns, not forced counts or hard stops."

**Current Implementation**: 
- ✅ Materials tracked with source (truck stock vs PO)
- ❌ No inventory quantity tracking
- ❌ No soft inventory model

**Action Required**: 
- Create soft inventory tracking (estimated quantities, not hard counts)
- Track usage patterns to estimate inventory
- No hard stops when "out of stock" - just warnings

### 7. **Scheduling with Payment Gating**
**Rod's Vision**: "Scheduling, including calendar synchronization, payment gating, and crew awareness. This will prevent unpaid or improperly scheduled jobs."

**Current Implementation**: 
- ✅ Calendar sync exists (Google Calendar)
- ✅ Conflict detection exists
- ❌ No payment gating (block scheduling if not paid)
- ❌ No crew awareness

**Action Required**: 
- Add payment status check before scheduling
- Block scheduling if down payment not received
- Add crew assignment and availability tracking

## Priority Actions

### High Priority (Core Vision)
1. **Single-line pricing presentation** - This is a major deviation
2. **Billing email enforcement** - Core requirement
3. **Pricing profiles** - Essential for different job types

### Medium Priority
4. **Down payments & progress payments** - Important for cash flow
5. **Job walkthrough mode** - Key differentiator
6. **Payment gating for scheduling** - Prevents unpaid work

### Lower Priority
7. **Soft inventory tracking** - Nice to have, can be added later

## Next Steps

1. Review this document with Rod
2. Prioritize which features to implement first
3. Update development roadmap
4. Begin implementation of high-priority items










