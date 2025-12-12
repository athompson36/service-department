# Day in the Life – With Updated Requirements

This narrative is tuned with Rod's feedback about:

- Starting with contact + job + billing info.
- Tying supplier payments to customer invoice payments.
- Having a tab for "Materials Used" with most-used items and truck stock vs PO differentiation.

## Morning Intake & Customer Info

1. A new customer texts or calls Rod.
2. Rod opens the app and taps **New Job → Send Intake Link**.
3. Customer receives a branded text:
   > "This is PROPER Management. Tap here to enter your job site address, billing address, email for invoicing, and optionally upload a photo of your business card or plans."
4. Customer fills out the form:
   - Contact name & phone
   - Job site physical address
   - Billing name
   - Billing address
   - Billing email
   - Optional business card photo

5. The system creates a **job record** with:
   - Contact info
   - Job site address
   - Billing address + billing email
   - Link to uploaded card (and OCR-extracted data)

If the customer doesn't use the link, Rod can instead snap a photo of their card in the app and have the
fields auto-filled on-site.

## Job Walk & Materials

At the job site:

1. Rod taps **Open Job → Start Walkthrough**.
2. He uses his iPhone or Apple Watch to:
   - Record voice notes ("Need new 20A circuit for kitchen island, about 40 ft of 12/2, add GFCI, etc.")
   - Take photos of panels, fixtures, nameplates.
3. AI converts this into a structured scope:
   - Job type (service, bid, emergency)
   - List of suggested materials
   - Rough labor estimate

Rod can open the **Materials Used tab**, which includes:

- A **Most Used Items** section (e.g. 20A breakers, 12/2 NM, typical receptacles, wirenuts).
- Search for any part in the **standard parts database**.
- For each line item, specify **source**:
  - Truck stock
  - Purchase Order (PO) / supplier invoice
  - Mixed (internally split into truck + PO quantities)

This tab becomes the field-friendly way to compile materials used on the job.

## Quote & Approval

The system uses Rod's quoting rules to:

- Price materials from the supply house price sheet/API.
- Apply markups.
- Calculate labor by role and difficulty.
- Generate a clean, branded quote.

Rod reviews and approves the quote; customer receives it by email/text with an approve button.

## Scheduling & Calendar

When client approves:

- A job is scheduled into Rod's and his crew's calendars.
- Conflicts with personal calendar entries are flagged.
- Travel time and job duration are considered.

## Invoicing & Supplier Payments

When the job is marked complete:

1. The app uses the **Materials Used** tab + time entries to generate a draft invoice.
2. Invoice is sent to the customer's **billing email** after Rod's approval.
3. When the customer pays:
   - The payment is matched to the job and work order/PO number.
   - The system identifies which supplier invoices/POS are tied to that job.
   - **Supplier payments are scheduled** (e.g. via bank integration) only after the customer payment is received, according to rules Rod sets (immediately, or with a buffer).

This keeps cash flow healthier and reduces the risk of paying out of pocket too far ahead of receipts.

## End of Day

Rod sees a summary:

- Jobs completed, quotes sent, invoices paid.
- Supplier payments pending/released.
- Upcoming licenses or filings.
- Inventory levels for key truck stock items that fell below threshold.

He goes home feeling like the office is under control.
