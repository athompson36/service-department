/**
 * Setup Google OAuth
 * Interactive script to set up Google OAuth for calendar and email
 */

import readline from 'readline';
import {
  initializeGoogleAuth,
  getAuthUrl,
  getTokensFromCode,
  testCalendarSync,
  testGmailSend,
} from '../src/services/googleService';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(query: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(query, resolve);
  });
}

async function main() {
  console.log('🔧 Google OAuth Setup for Service Department OS\n');
  console.log('This script will help you set up Google Calendar and Gmail integration.\n');
  console.log('You need to:');
  console.log('1. Go to https://console.cloud.google.com/');
  console.log('2. Create a new project or select existing');
  console.log('3. Enable Google Calendar API and Gmail API');
  console.log('4. Create OAuth 2.0 credentials');
  console.log('5. Add authorized redirect URI: http://localhost:4000/api/google/callback\n');

  const clientId = await question('Enter your Google OAuth Client ID: ');
  const clientSecret = await question('Enter your Google OAuth Client Secret: ');
  const redirectUri = await question('Enter redirect URI (default: http://localhost:4000/api/google/callback): ') || 'http://localhost:4000/api/google/callback';

  console.log('\n📋 Initializing OAuth client...');
  initializeGoogleAuth(clientId, clientSecret, redirectUri);

  console.log('\n🔗 Getting authorization URL...');
  const authUrl = getAuthUrl();
  
  console.log('\n✅ Authorization URL generated!');
  console.log('\n👉 Please visit this URL in your browser:');
  console.log(authUrl);
  console.log('\nAfter authorizing, you will be redirected. Copy the "code" parameter from the URL.\n');

  const code = await question('Paste the authorization code here: ');

  console.log('\n🔄 Exchanging code for tokens...');
  try {
    const tokens = await getTokensFromCode(code);
    
    console.log('\n✅ Successfully obtained tokens!');
    console.log('\n📝 IMPORTANT: Save these credentials securely:');
    console.log('\nRefresh Token:', tokens.refreshToken);
    console.log('\nAdd these to your .env file:');
    console.log(`GOOGLE_CLIENT_ID=${clientId}`);
    console.log(`GOOGLE_CLIENT_SECRET=${clientSecret}`);
    console.log(`GOOGLE_REDIRECT_URI=${redirectUri}`);
    console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refreshToken}`);
    console.log(`GOOGLE_CALENDAR_ID=primary`);

    console.log('\n🧪 Testing calendar sync...');
    const calendarTest = await testCalendarSync();
    if (calendarTest.success) {
      console.log('✅ Calendar sync test successful!');
      console.log('   Event ID:', calendarTest.eventId);
      console.log('   View event:', calendarTest.htmlLink);
    } else {
      console.log('❌ Calendar sync test failed:', calendarTest.error);
    }

    console.log('\n🧪 Testing email send...');
    const testEmail = await question('Enter your email to receive test email: ');
    if (testEmail) {
      const emailTest = await testGmailSend(testEmail);
      if (emailTest.success) {
        console.log('✅ Email test successful!');
        console.log('   Message ID:', emailTest.messageId);
        console.log('   Check your inbox for the test email.');
      } else {
        console.log('❌ Email test failed:', emailTest.error);
      }
    }

    console.log('\n✅ Setup complete!');
  } catch (error: any) {
    console.error('\n❌ Error:', error.message);
    console.error('Please check your credentials and try again.');
  }

  rl.close();
}

main().catch(console.error);









