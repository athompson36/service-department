# Google OAuth Quick Start Guide

## Prerequisites

You need to get OAuth credentials from Google Cloud Console. The email/password you provided (`sd.os.system@gmail.com` / `Pa$$w0rd-3636`) is for signing in during the OAuth flow, but you still need to create OAuth credentials.

## Step 1: Get OAuth Credentials

1. **Go to Google Cloud Console**: https://console.cloud.google.com/
2. **Sign in** with `sd.os.system@gmail.com`
3. **Create or select a project**
4. **Enable APIs**:
   - Go to "APIs & Services" → "Library"
   - Search for and enable:
     - **Google Calendar API**
     - **Gmail API**
5. **Create OAuth Credentials**:
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "OAuth client ID"
   - If prompted, configure OAuth consent screen:
     - User Type: External (or Internal if using Google Workspace)
     - App name: "The Service Department OS"
     - User support email: `sd.os.system@gmail.com`
     - Developer contact: `sd.os.system@gmail.com`
     - Scopes: Add `https://www.googleapis.com/auth/calendar` and `https://www.googleapis.com/auth/gmail.send`
   - Application type: **Web application**
   - Name: "Service Department OS Backend"
   - Authorized redirect URIs: `http://localhost:4000/api/google/callback`
   - Click "Create"
6. **Copy the credentials**:
   - Client ID (looks like: `123456789-abcdefg.apps.googleusercontent.com`)
   - Client Secret (looks like: `<REDACTED_GOOGLE_CLIENT_SECRET>`)

## Step 2: Run Setup Script

Once you have the Client ID and Client Secret, run:

```bash
cd backend
npx ts-node scripts/setup-google-with-creds.ts <CLIENT_ID> <CLIENT_SECRET>
```

This will generate an authorization URL. Visit it in your browser and:
1. Sign in with `sd.os.system@gmail.com`
2. Grant permissions
3. Copy the `code` parameter from the redirect URL

Then run the script again with the code:

```bash
npx ts-node scripts/setup-google-with-creds.ts <CLIENT_ID> <CLIENT_SECRET> <AUTH_CODE>
```

## Step 3: Add to .env

The script will output the credentials to add to your `.env` file:

```env
GOOGLE_CLIENT_ID=your_client_id_here
GOOGLE_CLIENT_SECRET=your_client_secret_here
GOOGLE_REDIRECT_URI=http://localhost:4000/api/google/callback
GOOGLE_REFRESH_TOKEN=your_refresh_token_here
GOOGLE_CALENDAR_ID=primary
```

## Step 4: Test

Test the integration:

```bash
npx ts-node scripts/test-google-sync.ts
```

## Alternative: Using Environment Variables

You can also set the credentials in `.env` first, then run:

```bash
# First run - generates auth URL
npx ts-node scripts/setup-google-with-creds.ts

# After getting auth code, run with code
npx ts-node scripts/setup-google-with-creds.ts "" "" <AUTH_CODE>
```

## Troubleshooting

**"Redirect URI mismatch"**
- Make sure the redirect URI in Google Cloud Console exactly matches: `http://localhost:4000/api/google/callback`

**"Access blocked: This app's request is invalid"**
- Make sure you've configured the OAuth consent screen
- Make sure you've added the required scopes

**"Invalid grant"**
- The authorization code expires quickly (usually within minutes)
- Get a fresh code by visiting the auth URL again

**"No refresh token"**
- Make sure `prompt: 'consent'` is used (already in the code)
- Make sure you're not reusing an existing authorization









