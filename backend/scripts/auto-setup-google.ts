/**
 * Auto-setup Google OAuth with automatic callback handling
 */

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import http from 'http';
import { URL } from 'url';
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
  const jsonFileName = 'client_secret_300572115166-qgoubkrecrlmgd38c84a9alcmqnip139.apps.googleusercontent.com.json';
  const jsonPath = '/Users/andrew/Downloads/' + jsonFileName;

  if (!fs.existsSync(jsonPath)) {
    console.error('❌ Could not find credentials JSON file at:', jsonPath);
    process.exit(1);
  }

  let credentials: GoogleCredentials;
  try {
    const fileContent = fs.readFileSync(jsonPath, 'utf8');
    credentials = JSON.parse(fileContent);
  } catch (error: any) {
    console.error('❌ Error reading credentials file:', error.message);
    process.exit(1);
  }

  const creds = credentials.web || credentials.installed;
  if (!creds) {
    console.error('❌ Invalid credentials file format');
    process.exit(1);
  }

  const clientId = creds.client_id;
  const clientSecret = creds.client_secret;
  const redirectUri = 'http://localhost:4001/api/google/callback'; // Use port 4001

  console.log('🔧 Auto Google OAuth Setup\n');
  console.log('Account: sd.os.system@gmail.com\n');

  console.log('📋 Initializing OAuth client...');
  initializeGoogleAuth(clientId, clientSecret, redirectUri);

  console.log('🔗 Getting authorization URL...');
  const authUrl = getAuthUrl();
  
  console.log('\n✅ Authorization URL generated!');
  console.log('\n👉 Opening browser...');
  console.log('\n' + authUrl + '\n');
  
  // Try to open browser
  const { exec } = require('child_process');
  exec(`open "${authUrl}"`, (error: any) => {
    if (error) {
      console.log('⚠️  Could not auto-open browser. Please visit the URL above manually.');
    }
  });

  console.log('📝 Instructions:');
  console.log('1. Sign in with: sd.os.system@gmail.com');
  console.log('2. Grant permissions for Calendar and Gmail');
  console.log('3. Wait for automatic callback...\n');

  // Start HTTP server to catch callback
  const server = http.createServer(async (req, res) => {
    if (!req.url) {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    const url = new URL(req.url, `http://${req.headers.host}`);
    
    if (url.pathname === '/api/google/callback') {
      const code = url.searchParams.get('code');
      const error = url.searchParams.get('error');

      if (error) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <html>
            <body style="font-family: Arial; padding: 40px; text-align: center;">
              <h1 style="color: red;">❌ Authorization Failed</h1>
              <p>Error: ${error}</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);
        server.close();
        process.exit(1);
        return;
      }

      if (!code) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <html>
            <body style="font-family: Arial; padding: 40px; text-align: center;">
              <h1>⏳ Processing...</h1>
              <p>Please wait while we complete the setup...</p>
            </body>
          </html>
        `);
        return;
      }

      // Exchange code for tokens
      try {
        console.log('\n🔄 Exchanging authorization code for tokens...');
        const tokens = await getTokensFromCode(code);
        
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <html>
            <body style="font-family: Arial; padding: 40px; text-align: center;">
              <h1 style="color: green;">✅ Success!</h1>
              <p>Google OAuth setup completed successfully.</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);

        console.log('\n✅ Successfully obtained tokens!');
        console.log('\n📝 Add these to your .env file:');
        console.log(`GOOGLE_CLIENT_ID=${clientId}`);
        console.log(`GOOGLE_CLIENT_SECRET=${clientSecret}`);
        console.log(`GOOGLE_REDIRECT_URI=${redirectUri}`);
        console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refreshToken}`);
        console.log(`GOOGLE_CALENDAR_ID=primary`);

        // Write to .env file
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
        console.log('\n✅ Credentials saved to .env file!');

        // Test the integration
        await runTests();

        server.close();
        process.exit(0);
      } catch (error: any) {
        console.error('\n❌ Error exchanging code:', error.message);
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <html>
            <body style="font-family: Arial; padding: 40px; text-align: center;">
              <h1 style="color: red;">❌ Error</h1>
              <p>${error.message}</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);
        server.close();
        process.exit(1);
      }
    } else {
      res.writeHead(404);
      res.end('Not Found');
    }
  });

  const port = 4001; // Use different port to avoid conflict
  server.listen(port, () => {
    console.log(`🌐 Listening for OAuth callback on http://localhost:${port}`);
    console.log('   (Server will close automatically after setup)\n');
  });

  // Timeout after 5 minutes
  setTimeout(() => {
    console.log('\n⏱️  Timeout: No callback received after 5 minutes');
    server.close();
    process.exit(1);
  }, 5 * 60 * 1000);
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

