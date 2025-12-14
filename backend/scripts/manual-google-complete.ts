/**
 * Manually complete Google OAuth setup
 * Use this if you have the authorization code from the browser URL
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
  console.log('🔧 Manual Google OAuth Setup Completion\n');

  // Try to get code from command line or prompt
  let authCode = process.argv[2];

  if (!authCode) {
    console.log('📝 To get the authorization code:');
    console.log('1. Check your browser history for: http://localhost:4000/api/google/callback?code=...');
    console.log('2. Or visit the authorization URL again and copy the code from the redirect\n');
    console.log('If you already authorized but didn\'t see a code, try:');
    console.log('1. Visit: https://accounts.google.com/o/oauth2/v2/auth?access_type=offline&scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fcalendar%20https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fcalendar.events%20https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fgmail.send%20https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fgmail.compose&prompt=consent&response_type=code&client_id=300572115166-qgoubkrecrlmgd38c84a9alcmqnip139.apps.googleusercontent.com&redirect_uri=http%3A%2F%2Flocalhost%3A4000%2Fapi%2Fgoogle%2Fcallback');
    console.log('2. After allowing, check the URL in the address bar for the code parameter\n');
    
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    authCode = await new Promise((resolve) => {
      rl.question('Paste the authorization code here (or press Enter to exit): ', (answer: string) => {
        rl.close();
        resolve(answer.trim());
      });
    });

    if (!authCode) {
      console.log('Exiting...');
      process.exit(0);
    }
  }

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
      console.error('\n💡 The authorization code may have expired or been used already.');
      console.error('   Please get a fresh code by visiting the authorization URL again.');
    }
    process.exit(1);
  }
}

main().catch(console.error);

