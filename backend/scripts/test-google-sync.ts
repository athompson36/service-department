/**
 * Test Google Calendar and Email Sync
 * Tests the Google integration with stored credentials
 */

import dotenv from 'dotenv';
import path from 'path';
import {
  initializeGoogleAuth,
  getValidAccessToken,
  getPrimaryCalendarId,
  testCalendarSync,
  testGmailSend,
} from '../src/services/googleService';
import { env } from '../src/config/env';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

async function main() {
  console.log('🧪 Testing Google Calendar and Email Sync\n');

  // Check if credentials are configured
  if (!env.googleClientId || !env.googleClientSecret) {
    console.error('❌ Google OAuth credentials not configured!');
    console.error('Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env file');
    process.exit(1);
  }

  if (!env.googleRefreshToken) {
    console.error('❌ Google refresh token not configured!');
    console.error('Please run setup-google-oauth.ts first to get a refresh token');
    process.exit(1);
  }

  try {
    console.log('📋 Initializing Google OAuth...');
    initializeGoogleAuth(
      env.googleClientId,
      env.googleClientSecret,
      env.googleRedirectUri,
      env.googleRefreshToken
    );

    console.log('✅ OAuth initialized\n');

    console.log('🔑 Getting access token...');
    const accessToken = await getValidAccessToken();
    console.log('✅ Access token obtained\n');

    console.log('📅 Getting primary calendar ID...');
    const calendarId = await getPrimaryCalendarId();
    console.log(`✅ Calendar ID: ${calendarId}\n`);

    console.log('🧪 Testing calendar sync...');
    const calendarTest = await testCalendarSync();
    if (calendarTest.success) {
      console.log('✅ Calendar sync test PASSED!');
      console.log(`   Event ID: ${calendarTest.eventId}`);
      console.log(`   View event: ${calendarTest.htmlLink}\n`);
    } else {
      console.log('❌ Calendar sync test FAILED!');
      console.log(`   Error: ${calendarTest.error}\n`);
    }

    console.log('📧 Testing email send...');
    const testEmail = process.argv[2] || 'sd.os.system@gmail.com';
    console.log(`   Sending test email to: ${testEmail}`);
    const emailTest = await testGmailSend(testEmail);
    if (emailTest.success) {
      console.log('✅ Email test PASSED!');
      console.log(`   Message ID: ${emailTest.messageId}\n`);
    } else {
      console.log('❌ Email test FAILED!');
      console.log(`   Error: ${emailTest.error}\n`);
    }

    console.log('✅ All tests complete!');
  } catch (error: any) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

main();









