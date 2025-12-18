# Mobile App Testing Guide

## Current Status

✅ **Backend**: Running at http://192.168.4.100:4000  
✅ **Dependencies**: Installed  
🔄 **Expo Server**: Starting...

## Quick Test Steps

### 1. Start the App

The Expo server should be starting. You should see:
- QR code in terminal
- Options to press `i` (iOS) or `a` (Android)
- Or scan QR with Expo Go app

### 2. Get an API Key

First, you need an API key to login. Try one of these methods:

**Option A: Create via API (if endpoint works)**
```bash
curl -X POST http://192.168.4.100:4000/api/users \
  -H "Content-Type: application/json" \
  -d '{"email":"rod@example.com","name":"Rod","role":"admin"}'
```

**Option B: Use existing API key**
If you already have an API key from previous setup, use that.

**Option C: Create via backend directly**
You may need to create users through the backend admin interface or database directly.

### 3. Login to App

1. Open the app (via Expo Go or simulator)
2. Enter your API key
3. Tap "Login"
4. You should see the Home screen

### 4. Test Core Features

#### Home Screen
- ✅ Should show welcome message
- ✅ Should show your name and role
- ✅ All menu items should be visible
- ✅ Tap each menu item to navigate

#### Jobs
1. Tap "Jobs" tab or menu item
2. Should see jobs list (may be empty)
3. Tap "+" button to create job
4. Fill form and submit
5. View job details
6. Try updating status

#### Customers
1. Tap "Customers" tab or menu item
2. Should see customers list
3. Tap "+" to create customer
4. Search for customers
5. View customer details
6. Create job from customer

#### Quotes
1. Tap "Quotes" from home
2. View quotes list
3. Generate quote from a job
4. View quote details
5. If admin, approve quote

#### Invoices
1. Tap "Invoices" from home
2. View invoices list
3. Generate invoice from completed job
4. View invoice details

### 5. Test Error Scenarios

- ❌ Try invalid API key → Should show error
- ❌ Try network error → Should show error message
- ❌ Try invalid form data → Should show validation errors

## Common Issues & Solutions

### "Network Error"
- **Check**: Backend is running at http://192.168.4.100:4000
- **Check**: Device/simulator can reach that IP
- **Fix**: Update API URL in `src/config/api.ts` if needed

### "Unauthorized"
- **Check**: API key is correct
- **Check**: API key is stored in AsyncStorage
- **Fix**: Log out and log back in

### Expo Server Not Starting
- **Fix**: Run `npm start` manually in mobile directory
- **Fix**: Clear cache: `npx expo start -c`
- **Fix**: Check Node.js version (need 18+)

### TypeScript Errors
- **Note**: Navigation type errors are warnings, app still works
- **Fix**: Install missing dependencies if needed

## Testing Checklist

Use `TEST_RESULTS.md` to track your testing progress. Check off items as you test them.

## Next Steps After Testing

1. Document any bugs found
2. Test on physical devices
3. Test on both iOS and Android
4. Performance testing with large datasets
5. User acceptance testing

## Need Help?

- Check `QUICK_START.md` for setup
- Check `TESTING.md` for detailed testing guide
- Check backend logs if API calls fail
- Check Expo logs if app crashes










