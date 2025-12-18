/**
 * Setup Google OAuth from JSON credentials file
 */

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import {
  initializeGoogleAuth,
  getAuthUrl,
  getTokensFromCode,
  testCalendarSync,
  testGmailSend,
} from '../src/services/googleService';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

interface GoogleCredentials {
  web?: {
    client_id: string;
    client_secret: string;
    redirect_uris: string[];
  };
  installed?: {
    client_id: string;
    client_secret: string;
    redirect_uris: string[];
  };
}

async function main() {
  // Try to find the JSON file
  const jsonFileName = 'client_secret_300572115166-qgoubkrecrlmgd38c84a9alcmqnip139.apps.googleusercontent.com.json';
  const possiblePaths = [
    path.join(__dirname, '..', jsonFileName),
    path.join(__dirname, '..', '..', jsonFileName),
    path.join(process.cwd(), jsonFileName),
    path.join(process.env.HOME || '', 'Downloads', jsonFileName),
    path.join(process.env.HOME || '', 'Desktop', jsonFileName),
    process.argv[2] || '', // Allow path as argument
  ];

  let jsonPath: string | null = null;
  let credentials: GoogleCredentials | null = null;

  for (const possiblePath of possiblePaths) {
    if (possiblePath && fs.existsSync(possiblePath)) {
      jsonPath = possiblePath;
      try {
        const fileContent = fs.readFileSync(possiblePath, 'utf8');
        credentials = JSON.parse(fileContent);
        console.log(`✅ Found credentials file: ${possiblePath}`);
        break;
      } catch (error) {
        console.error(`❌ Error reading ${possiblePath}:`, error);
      }
    }
  }

  if (!credentials) {
    console.error('❌ Could not find credentials JSON file');
    console.error('Looking for:', jsonFileName);
    console.error('Searched in:', possiblePaths.filter(p => p));
    console.error('\nPlease provide the path to the JSON file:');
    console.error(`  npx ts-node scripts/setup-google-from-json.ts <path-to-json-file>`);
    process.exit(1);
  }

  // Extract credentials
  const creds = credentials.web || credentials.installed;
  if (!creds) {
    console.error('❌ Invalid credentials file format');
    process.exit(1);
  }

  const clientId = creds.client_id;
  const clientSecret = creds.client_secret;
  const redirectUri = creds.redirect_uris?.[0] || 'http://localhost:4000/api/google/callback';

  console.log('🔧 Google OAuth Setup from JSON file\n');
  console.log('Account: sd.os.system@gmail.com\n');
  console.log(`Client ID: ${clientId.substring(0, 30)}...\n`);

  console.log('📋 Initializing OAuth client...');
  initializeGoogleAuth(clientId, clientSecret, redirectUri);

  const authCode = process.argv[3]; // Optional auth code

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
    console.log(`   npx ts-node scripts/setup-google-from-json.ts "${jsonPath}" <AUTH_CODE>`);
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









