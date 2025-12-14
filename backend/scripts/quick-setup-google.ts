/**
 * Quick Google OAuth Setup
 * Simplified setup using provided credentials
 * 
 * This script helps you get OAuth credentials from Google Cloud Console
 * and test the integration.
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
  console.log('🔧 Quick Google OAuth Setup for Service Department OS\n');
  console.log('Account: sd.os.system@gmail.com\n');
  console.log('📋 Steps to get OAuth credentials:');
  console.log('1. Go to https://console.cloud.google.com/');
  console.log('2. Create a new project or select existing');
  console.log('3. Enable APIs:');
  console.log('   - Google Calendar API');
  console.log('   - Gmail API');
  console.log('4. Go to "Credentials" → "Create Credentials" → "OAuth client ID"');
  console.log('5. Application type: "Web application"');
  console.log('6. Authorized redirect URIs: http://localhost:4000/api/google/callback');
  console.log('7. Copy the Client ID and Client Secret\n');

  const clientId = process.env.GOOGLE_CLIENT_ID || await prompt('Enter Google OAuth Client ID: ');
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || await prompt('Enter Google OAuth Client Secret: ');
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/google/callback';

  console.log('\n📋 Initializing OAuth client...');
  initializeGoogleAuth(clientId, clientSecret, redirectUri);

  console.log('\n🔗 Getting authorization URL...');
  const authUrl = getAuthUrl();
  
  console.log('\n✅ Authorization URL generated!');
  console.log('\n👉 IMPORTANT: Visit this URL in your browser:');
  console.log(authUrl);
  console.log('\n📝 Instructions:');
  console.log('1. Sign in with: sd.os.system@gmail.com');
  console.log('2. Grant permissions for Calendar and Gmail');
  console.log('3. After redirect, copy the "code" parameter from the URL');
  console.log('   (It will look like: ?code=4/0A...)\n');

  const code = await prompt('Paste the authorization code here: ');

  console.log('\n🔄 Exchanging code for tokens...');
  try {
    const tokens = await getTokensFromCode(code);
    
    console.log('\n✅ Successfully obtained tokens!');
    console.log('\n📝 Add these to your .env file:');
    console.log(`GOOGLE_CLIENT_ID=${clientId}`);
    console.log(`GOOGLE_CLIENT_SECRET=${clientSecret}`);
    console.log(`GOOGLE_REDIRECT_URI=${redirectUri}`);
    console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refreshToken}`);
    console.log(`GOOGLE_CALENDAR_ID=primary`);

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
  } catch (error: any) {
    console.error('\n❌ Error:', error.message);
    console.error('Please check your credentials and try again.');
    process.exit(1);
  }
}

import * as readline from 'readline';

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer: string) => {
      rl.close();
      resolve(answer);
    });
  });
}

main().catch(console.error);

