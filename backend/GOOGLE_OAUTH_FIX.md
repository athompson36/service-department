# Fix Google OAuth "Access Denied" Error

## Problem
You're seeing: "Access blocked: service-department-os has not completed the Google verification process"

## Solution: Add Test User

The OAuth app is in testing mode. You need to add `sd.os.system@gmail.com` as a test user.

### Steps:

1. **Go to Google Cloud Console:**
   - https://console.cloud.google.com/apis/credentials/consent
   - Sign in with the account that created the project

2. **Select your project:**
   - Make sure "service-department-os" is selected

3. **Add Test User:**
   - Scroll down to the "Test users" section
   - Click "+ ADD USERS" button
   - Enter: `sd.os.system@gmail.com`
   - Click "ADD"
   - Click "SAVE AND CONTINUE" at the bottom

4. **Try Authorization Again:**
   - Visit the authorization URL again
   - You should now be able to authorize

## Alternative: Publish the App (Not Recommended Yet)

If you want to skip test users, you can publish the app:
1. Go to OAuth consent screen
2. Click "PUBLISH APP"
3. Confirm publishing

**Warning:** Publishing makes the app available to all Google users. Only do this when ready for production.

## After Adding Test User

Once the test user is added, run:
```bash
cd backend
npx ts-node scripts/manual-google-complete.ts
```

Then visit the authorization URL and paste the code when prompted.









