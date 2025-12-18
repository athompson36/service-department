/**
 * Final Google OAuth Setup - Ensures backend is ready and opens auth URL
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function main() {
  console.log('🔧 Final Google OAuth Setup\n');
  console.log('This will:');
  console.log('1. Check if backend is running');
  console.log('2. Open authorization URL');
  console.log('3. Backend callback will automatically complete setup\n');

  // Check if backend is running
  try {
    const { stdout } = await execAsync('lsof -ti:4000');
    if (stdout.trim()) {
      console.log('✅ Backend is running on port 4000\n');
    }
  } catch (error) {
    console.log('⚠️  Backend is NOT running on port 4000');
    console.log('   Please start the backend first:');
    console.log('   cd backend && npm run dev\n');
    process.exit(1);
  }

  const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?access_type=offline&scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fcalendar%20https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fcalendar.events%20https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fgmail.send%20https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fgmail.compose&prompt=consent&response_type=code&client_id=300572115166-qgoubkrecrlmgd38c84a9alcmqnip139.apps.googleusercontent.com&redirect_uri=http%3A%2F%2Flocalhost%3A4000%2Fapi%2Fgoogle%2Fcallback';

  console.log('🔗 Opening authorization URL...\n');
  console.log('After you click "Allow", you will be redirected to:');
  console.log('http://localhost:4000/api/google/callback?code=...\n');
  console.log('The backend will automatically:');
  console.log('- Capture the authorization code');
  console.log('- Exchange it for tokens');
  console.log('- Save credentials to .env');
  console.log('- Test calendar and email sync');
  console.log('- Show you the results in the browser\n');

  try {
    await execAsync(`open "${authUrl}"`);
    console.log('✅ Browser opened!\n');
  } catch (error) {
    console.log('⚠️  Could not auto-open browser. Please visit:');
    console.log(authUrl);
  }
}

main().catch(console.error);









