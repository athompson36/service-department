/**
 * Extract and use authorization code from URL
 * Usage: npx ts-node scripts/get-code-from-url.ts "http://localhost:4000/api/google/callback?code=4/0A..."
 */

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import {
  initializeGoogleAuth,
  getTokensFromCode,
  testCalendarSync,
  testGmailSend,
} from '../src/services/googleService';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

const clientId = '300572115166-qgoubkrecrlmgd38c84a9alcmqnip139.apps.googleusercontent.com';
const clientSecret = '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';
const redirectUri = 'http://localhost:4000/api/google/callback';

async function main() {
  let authCode = process.argv[2];

  if (!authCode) {
    console.log('❌ No authorization code provided!\n');
    console.log('Usage:');
    console.log('  npx ts-node scripts/get-code-from-url.ts <CODE>');
    console.log('  OR');
    console.log('  npx ts-node scripts/get-code-from-url.ts "http://localhost:4000/api/google/callback?code=4/0A..."\n');
    console.log('To get the code:');
    console.log('1. After authorizing, check the browser URL');
    console.log('2. Look for: ?code=4/0A...');
    console.log('3. Copy everything after code= (the entire long string)');
    process.exit(1);
  }

  // If it's a full URL, extract the code
  if (authCode.includes('code=')) {
    const url = new URL(authCode);
    authCode = url.searchParams.get('code') || authCode;
  }

  console.log('🔧 Completing Google OAuth Setup\n');
  console.log('📋 Initializing OAuth client...');
  initializeGoogleAuth(clientId, clientSecret, redirectUri);

  console.log('🔄 Exchanging authorization code for tokens...');
  try {
    const tokens = await getTokensFromCode(authCode);
    
    console.log('\n✅ Successfully obtained tokens!');
    
    // Write to .env
    const envPath = path.join(__dirname, '..', '.env');
    let envContent = '';
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf8');
    }

    // Remove existing Google entries
    envContent = envContent.split('\n')
      .filter(line => !line.startsWith('GOOGLE_'))
      .join('\n');

    // Add new entries
    envContent += `\n# Google OAuth\n`;
    envContent += `GOOGLE_CLIENT_ID=${clientId}\n`;
    envContent += `GOOGLE_CLIENT_SECRET=${clientSecret}\n`;
    envContent += `GOOGLE_REDIRECT_URI=${redirectUri}\n`;
    envContent += `GOOGLE_REFRESH_TOKEN=${tokens.refreshToken}\n`;
    envContent += `GOOGLE_CALENDAR_ID=primary\n`;

    fs.writeFileSync(envPath, envContent);
    console.log('✅ Credentials saved to .env file!');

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
    if (error.message.includes('invalid_grant')) {
      console.error('\n💡 The authorization code may have expired.');
      console.error('   Please get a fresh code by visiting the authorization URL again.');
    }
    process.exit(1);
  }
}

main().catch(console.error);









