/**
 * Setup Google OAuth with provided credentials
 * Non-interactive version that uses environment variables or command line args
 */

import dotenv from 'dotenv';
import path from 'path';
import {
  initializeGoogleAuth,
  getAuthUrl,
  getTokensFromCode,
  testCalendarSync,
  testGmailSend,
} from '../src/services/googleService';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

async function main() {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.argv[2];
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.argv[3];
  const authCode = process.argv[4]; // Optional: if provided, will skip to token exchange
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/google/callback';

  if (!clientId || !clientSecret) {
    console.error('❌ Error: Google OAuth credentials required!');
    console.error('\nUsage:');
    console.error('  npx ts-node scripts/setup-google-with-creds.ts <CLIENT_ID> <CLIENT_SECRET> [AUTH_CODE]');
    console.error('\nOr set in .env:');
    console.error('  GOOGLE_CLIENT_ID=...');
    console.error('  GOOGLE_CLIENT_SECRET=...');
    console.error('\n📋 To get OAuth credentials:');
    console.error('1. Go to https://console.cloud.google.com/');
    console.error('2. Create/select project');
    console.error('3. Enable Google Calendar API and Gmail API');
    console.error('4. Create OAuth 2.0 Client ID (Web application)');
    console.error('5. Add redirect URI: http://localhost:4000/api/google/callback');
    process.exit(1);
  }

  console.log('🔧 Google OAuth Setup for Service Department OS\n');
  console.log('Account: sd.os.system@gmail.com\n');

  console.log('📋 Initializing OAuth client...');
  initializeGoogleAuth(clientId, clientSecret, redirectUri);

  if (authCode) {
    // Direct token exchange
    console.log('🔄 Exchanging authorization code for tokens...');
    try {
      const tokens = await getTokensFromCode(authCode);
      
      console.log('\n✅ Successfully obtained tokens!');
      console.log('\n📝 Add these to your .env file:');
      console.log(`GOOGLE_CLIENT_ID=${clientId}`);
      console.log(`GOOGLE_CLIENT_SECRET=${clientSecret}`);
      console.log(`GOOGLE_REDIRECT_URI=${redirectUri}`);
      console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refreshToken}`);
      console.log(`GOOGLE_CALENDAR_ID=primary`);

      // Test the integration
      await runTests();
    } catch (error: any) {
      console.error('\n❌ Error exchanging code:', error.message);
      process.exit(1);
    }
  } else {
    // Generate auth URL
    console.log('🔗 Getting authorization URL...');
    const authUrl = getAuthUrl();
    
    console.log('\n✅ Authorization URL generated!');
    console.log('\n👉 IMPORTANT: Visit this URL in your browser:');
    console.log('\n' + authUrl + '\n');
    console.log('📝 Instructions:');
    console.log('1. Sign in with: sd.os.system@gmail.com');
    console.log('2. Grant permissions for Calendar and Gmail');
    console.log('3. After redirect, copy the "code" parameter from the URL');
    console.log('   (It will look like: ?code=4/0A...)\n');
    console.log('4. Run this script again with the code:');
    console.log(`   npx ts-node scripts/setup-google-with-creds.ts ${clientId} ${clientSecret} <AUTH_CODE>`);
  }
}

async function runTests() {
  console.log('\n🧪 Testing calendar sync...');
  const calendarTest = await testCalendarSync();
  if (calendarTest.success) {
    console.log('✅ Calendar sync test PASSED!');
    console.log('   Event ID:', calendarTest.eventId);
    console.log('   View event:', calendarTest.htmlLink);
  } else {
    console.log('❌ Calendar sync test FAILED:', calendarTest.error);
  }

  console.log('\n🧪 Testing email send...');
  const testEmail = 'sd.os.system@gmail.com';
  console.log(`   Sending test email to: ${testEmail}`);
  const emailTest = await testGmailSend(testEmail);
  if (emailTest.success) {
    console.log('✅ Email test PASSED!');
    console.log('   Message ID:', emailTest.messageId);
    console.log('   Check your inbox for the test email.');
  } else {
    console.log('❌ Email test FAILED:', emailTest.error);
  }

  console.log('\n✅ Setup complete!');
  console.log('\n💡 The system will now automatically sync jobs to Google Calendar');
  console.log('   when you schedule them with "Sync to Calendar" enabled.');
}

main().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});









