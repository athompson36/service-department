# Admin App Verification Guide

## Add Buttons Verification

All pages have "Add" buttons in the header. If you don't see them, check:

1. **CSS Loading**: Ensure `glassTheme.css` is loaded
2. **Button Classes**: Buttons use `glass-button glass-button-primary`
3. **JavaScript Errors**: Check browser console for errors

### Pages with Add Buttons:
- ✅ **CustomersPage**: "+ Add Customer" button (line 140)
- ✅ **JobsPage**: "+ Add Job" button (line 221)
- ✅ **MaterialsPage**: "+ Add Part" button (line 133)
- ✅ **QuotesPage**: "+ Create Quote" button (line 189)
- ✅ **EmployeesPage**: "+ Add Employee" button (line 156)
- ✅ **EmailsPage**: "+ Send Email" button (line 158)
- ✅ **SchedulingPage**: "+ Add Schedule Item" button (line 137)

## Approval System Setup

### ✅ Fixed Issues:
1. **Time Card Approval**: Changed from POST to PUT (matches backend)
2. **Quote Approval**: Added `authenticateApiKey` middleware
3. **Email Approval**: Added `authenticateApiKey` middleware
4. **Invoice Approval**: Added `authenticateApiKey` middleware
5. **Time Card Approval**: Added `authenticateApiKey` middleware

### Approval Endpoints:
- **Quotes**: `POST /api/quotes/:id/approve` (requires admin)
- **Time Cards**: `PUT /api/employees/:id/time-cards/:timeCardId/approve` (requires admin)
- **Emails**: `POST /api/emails/:id/approve` (requires admin)
- **Invoices**: `POST /api/invoices/:id/approve` (requires admin)

## Testing Add Functionality

1. **Open any page** (Customers, Jobs, Materials, etc.)
2. **Look for "+ Add [Entity]" button** in the top-right header
3. **Click the button** - should open a modal
4. **Fill out the form** and click "Create [Entity]"
5. **Check for success notification**

## If Buttons Don't Appear

1. **Check Browser Console** for JavaScript errors
2. **Verify CSS is loaded**: Check Network tab for `glassTheme.css`
3. **Check React DevTools**: Verify components are rendering
4. **Verify API Key**: Ensure you're logged in with valid API key

## Common Issues

### Issue: Buttons not visible
**Solution**: Check if `glassTheme.css` is imported in `App.jsx`

### Issue: Modal doesn't open
**Solution**: Check browser console for errors, verify `Modal` component is imported

### Issue: Form submission fails
**Solution**: Check API endpoint, verify API key is set, check network tab for errors

### Issue: Approval fails with 401/403
**Solution**: Ensure API key has admin role, check backend logs






