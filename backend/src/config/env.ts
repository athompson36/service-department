export const env = {
  port: parseInt(process.env.PORT || '4000', 10),
  databaseUrl: process.env.DATABASE_URL || '',
  nodeEnv: process.env.NODE_ENV || 'development',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  plaidClientId: process.env.PLAID_CLIENT_ID || '',
  plaidSecret: process.env.PLAID_SECRET || '',
  plaidEnv: process.env.PLAID_ENV || 'sandbox',
  sendgridApiKey: process.env.SENDGRID_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || 'info@servicedepartment.com',
  emailFromName: process.env.EMAIL_FROM_NAME || 'The Service Department',
};

if (!env.databaseUrl) {
  console.warn('⚠️  DATABASE_URL is not set. Database operations will fail.');
}
if (!env.openaiApiKey) {
  console.warn('⚠️  OPENAI_API_KEY is not set. AI features will be limited or unavailable.');
}
if (!env.plaidClientId || !env.plaidSecret) {
  console.warn('⚠️  PLAID_CLIENT_ID and PLAID_SECRET are not set. Bank integration will be unavailable.');
}


