/**
 * Quick Google OAuth Setup - Direct execution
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

const clientId = '300572115166-qgoubkrecrlmgd38c84a9alcmqnip139.apps.googleusercontent.com';
const clientSecret = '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';
const redirectUri = 'http://localhost:4000/api/google/callback';

async function main() {
  console.log('🔧 Google OAuth Setup\n');
  console.log('Account: sd.os.system@gmail.com\n');

  console.log('📋 Initializing OAuth client...');
  initializeGoogleAuth(clientId, clientSecret, redirectUri);

  console.log('🔗 Getting authorization URL...');
  const authUrl = getAuthUrl();
  
  console.log('\n✅ Authorization URL:');
  console.log(authUrl);
  console.log('\n📝 Next steps:');
  console.log('1. Visit the URL above in your browser');
  console.log('2. Sign in with: sd.os.system@gmail.com');
  console.log('3. Grant permissions');
  console.log('4. Copy the "code" parameter from the redirect URL');
  console.log('5. Run: npx ts-node scripts/complete-google-setup.ts <CODE>\n');
}

main().catch(console.error);

