# Google Calendar and Email Setup Guide

This guide will help you set up Google Calendar and Gmail integration for The Service Department OS.

## Prerequisites

- Google account: `sd.os.system@gmail.com`
- Access to Google Cloud Console

## Step 1: Create OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the following APIs:
   - **Google Calendar API**
   - **Gmail API**
4. Go to **APIs & Services** → **Credentials**
5. Click **Create Credentials** → **OAuth client ID**
6. Configure OAuth consent screen (if not done):
   - User Type: Internal (if using Google Workspace) or External
   - App name: "The Service Department OS"
   - User support email: `sd.os.system@gmail.com`
   - Developer contact: `sd.os.system@gmail.com`
7. Create OAuth Client ID:
   - Application type: **Web application**
   - Name: "Service Department OS Backend"
   - Authorized redirect URIs: `http://localhost:4000/api/google/callback`
8. Copy the **Client ID** and **Client Secret**

## Step 2: Run Setup Script

Run the setup script to get your refresh token:

```bash
cd backend
npm run build
node dist/scripts/quick-setup-google.js
```

Or use TypeScript directly:

```bash
npx ts-node scripts/quick-setup-google.ts
```

The script will:
1. Ask for your Client ID and Client Secret
2. Generate an authorization URL
3. You'll visit the URL and sign in with `sd.os.system@gmail.com`
4. Grant permissions
5. Copy the authorization code from the redirect URL
6. Exchange it for a refresh token
7. Test calendar and email sync

## Step 3: Add to Environment Variables

Add these to your `.env` file:

```env
GOOGLE_CLIENT_ID=your_client_id_here
GOOGLE_CLIENT_SECRET=your_client_secret_here
GOOGLE_REDIRECT_URI=http://localhost:4000/api/google/callback
GOOGLE_REFRESH_TOKEN=your_refresh_token_here
GOOGLE_CALENDAR_ID=primary
```

## Step 4: Test the Integration

Run the test script:

```bash
npx ts-node scripts/test-google-sync.ts
```

Or test via API (requires admin API key):

```bash
# Test calendar sync
curl -X POST http://localhost:4000/api/google/test/calendar \
  -H "Authorization: Bearer YOUR_API_KEY"

# Test email send
curl -X POST http://localhost:4000/api/google/test/email \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"to": "sd.os.system@gmail.com"}'
```

## Automatic Calendar Sync

Once configured, jobs will automatically sync to Google Calendar when:
- A job is scheduled with "Sync to Calendar" enabled
- The system uses stored credentials (no need to pass accessToken)

## API Endpoints

All Google endpoints require admin authentication:

- `POST /api/google/initialize` - Initialize OAuth with credentials
- `GET /api/google/auth-url` - Get authorization URL
- `POST /api/google/tokens` - Exchange code for tokens
- `GET /api/google/access-token` - Get current access token
- `GET /api/google/calendar-id` - Get primary calendar ID
- `POST /api/google/test/calendar` - Test calendar sync
- `POST /api/google/test/email` - Test email send

## Troubleshooting

**Error: "Google OAuth not initialized"**
- Make sure you've run the setup script and added credentials to `.env`

**Error: "No refresh token available"**
- Re-run the setup script to get a new refresh token
- Make sure to grant all permissions during OAuth flow

**Calendar sync not working**
- Check that Google Calendar API is enabled
- Verify the refresh token is valid
- Check that the calendar ID is correct (usually "primary")

**Email not sending**
- Check that Gmail API is enabled
- Verify the account has permission to send emails
- Check spam folder for test emails









