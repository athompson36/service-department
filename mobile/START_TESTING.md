# 🚀 Start Testing the Mobile App

## Current Status

✅ **Backend**: Running at http://192.168.4.100:4000  
✅ **Expo Server**: Should be running (check terminal)  
✅ **Dependencies**: Installed

## Step 1: Get Your API Key

The users endpoint requires admin authentication, so you need to create the first user via script:

```bash
cd backend
npx ts-node scripts/create-first-user.ts
```

This will create Rod as the first admin user and give you an API key.

**OR** if you already have an API key, use that.

## Step 2: Access the App

### Option A: Physical Device
1. Install "Expo Go" app from App Store/Play Store
2. Look for QR code in terminal where `npm start` is running
3. Scan QR code with Expo Go app
4. App will load on your phone

### Option B: iOS Simulator (Mac only)
1. In terminal where Expo is running, press `i`
2. Simulator will open and app will load

### Option C: Android Emulator
1. In terminal where Expo is running, press `a`
2. Emulator will open and app will load

## Step 3: Login

1. Enter your API key in the login screen
2. Tap "Login"
3. You should see the Home screen

## Step 4: Test Features

### Quick Test Flow

1. **Home Screen**
   - ✅ See welcome message
   - ✅ See your name and role
   - ✅ All menu items visible

2. **Create Customer**
   - Tap "Customers" → "+" button
   - Fill form → Submit
   - ✅ Customer appears in list

3. **Create Job**
   - Tap "Jobs" → "+" button
   - Select customer → Fill address → Submit
   - ✅ Job appears in list

4. **View Job Details**
   - Tap a job from list
   - ✅ See all job information
   - ✅ Can update status
   - ✅ Can add materials
   - ✅ Can schedule job

5. **Generate Quote**
   - From job detail → "Generate Quote"
   - ✅ Quote created
   - ✅ Can approve (if admin)

6. **Test Other Features**
   - Quotes list
   - Invoices list
   - Materials management
   - Schedule view
   - Intake form

## Troubleshooting

### Can't See Expo QR Code
- Check terminal where `npm start` ran
- If not running, start it: `cd mobile && npm start`

### "Network Error"
- Verify backend: `curl http://192.168.4.100:4000/`
- Check API URL in `src/config/api.ts`
- Ensure device/simulator can reach backend IP

### "Unauthorized"
- Verify API key is correct
- Try creating new user via script
- Check backend logs for errors

### App Crashes
- Check Expo logs in terminal
- Check for TypeScript errors (warnings are OK)
- Try clearing cache: `npx expo start -c`

## Test Checklist

Use `TEST_RESULTS.md` to track your progress. Check off items as you test.

## Need Help?

- `QUICK_START.md` - Basic setup
- `TESTING_GUIDE.md` - Detailed testing instructions
- `TESTING.md` - Comprehensive testing guide

## What to Test

### Critical Paths
1. Login → Home → Create Customer → Create Job → Generate Quote → Approve Quote
2. Login → Home → Jobs → View Job → Add Materials → Schedule Job
3. Login → Home → Customers → View Customer → Create Job

### Edge Cases
- Empty lists
- Network errors
- Invalid form data
- Large datasets
- Offline behavior

### Admin Features
- Approve quotes
- Approve invoices
- View approvals screen
- Create users (if implemented)

Good luck testing! 🎉










