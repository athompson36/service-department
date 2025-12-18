# Mobile App Testing Guide

## Quick Start

1. **Install Dependencies**
   ```bash
   cd mobile
   npm install
   ```

2. **Configure API URL**
   Update `src/config/api.ts` with your backend URL:
   ```typescript
   const API_BASE_URL = 'http://192.168.4.100:4000'; // Your backend URL
   ```

3. **Start Expo**
   ```bash
   npm start
   ```

4. **Run on Device/Simulator**
   - Press `i` for iOS simulator
   - Press `a` for Android emulator
   - Scan QR code with Expo Go app on physical device

## Testing Checklist

### Authentication
- [ ] Login with valid API key
- [ ] Login with invalid API key shows error
- [ ] API key persists after app restart
- [ ] Logout clears API key
- [ ] Admin vs Staff role display

### Jobs
- [ ] View jobs list
- [ ] Filter jobs by status
- [ ] Pull to refresh
- [ ] View job details
- [ ] Create new job
- [ ] Edit existing job
- [ ] Update job status
- [ ] Delete job
- [ ] View job materials
- [ ] Add materials to job

### Customers
- [ ] View customers list
- [ ] Search customers
- [ ] View customer details
- [ ] Create new customer
- [ ] Edit customer
- [ ] View customer jobs
- [ ] Create job from customer

### Quotes
- [ ] View quotes list
- [ ] Filter quotes by status
- [ ] View quote details
- [ ] Generate quote from job
- [ ] Approve quote (admin only)
- [ ] Send quote
- [ ] Accept/reject quote

### Invoices
- [ ] View invoices list
- [ ] Filter invoices by status
- [ ] View invoice details
- [ ] Generate invoice from job
- [ ] Approve invoice (admin only)
- [ ] Mark invoice as paid
- [ ] Void invoice

### Materials
- [ ] View parts list
- [ ] Search parts
- [ ] Filter by category
- [ ] View part details
- [ ] View suppliers list
- [ ] View supplier details
- [ ] View job materials
- [ ] Add material to job

### Scheduling
- [ ] View schedule
- [ ] Schedule job
- [ ] Check conflicts
- [ ] Unschedule job
- [ ] View upcoming jobs

### Intake
- [ ] Fill intake form
- [ ] Select existing customer
- [ ] Create new customer via intake
- [ ] Generate intake link
- [ ] Share intake link

### Approvals (Admin Only)
- [ ] View pending approvals
- [ ] Approve quote
- [ ] Approve invoice
- [ ] View approval details

## Common Issues

### API Connection Errors
- Verify backend is running
- Check API URL in `src/config/api.ts`
- Verify network connectivity
- Check CORS settings on backend

### Navigation Errors
- TypeScript navigation errors are warnings, app should still work
- If navigation fails, check route names in `App.tsx`

### Missing Dependencies
```bash
npm install @react-native-community/datetimepicker  # For date/time pickers
npm install @react-native-clipboard/clipboard      # For copy functionality
```

## Test Data

Create test data via API:
1. Create admin user: `POST /api/users` with role "admin"
2. Create staff user: `POST /api/users` with role "staff"
3. Use API keys from user creation for login

## Performance Testing

- Test with large lists (100+ items)
- Test pull-to-refresh performance
- Test search/filter performance
- Test offline behavior (should show errors gracefully)

## Device Testing

Test on:
- iOS Simulator
- Android Emulator
- Physical iOS device
- Physical Android device

## Next Steps After Testing

1. Fix any bugs found
2. Improve error messages
3. Add loading states where missing
4. Optimize performance
5. Add offline support
6. Prepare for app store submission










