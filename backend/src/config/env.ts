export const env = {
  port: parseInt(process.env.PORT || '4000', 10),
  databaseUrl: process.env.DATABASE_URL || '',
  nodeEnv: process.env.NODE_ENV || 'development',
  // OpenAI API Keys (default and per-agent)
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiApiKeyJobInterpretation: process.env.OPENAI_API_KEY_JOB_INTERPRETATION || '',
  openaiApiKeyImageAnalysis: process.env.OPENAI_API_KEY_IMAGE_ANALYSIS || '',
  openaiApiKeyOCR: process.env.OPENAI_API_KEY_OCR || '',
  openaiApiKeyBusinessCard: process.env.OPENAI_API_KEY_BUSINESS_CARD || '',
  openaiApiKeyVoiceTranscription: process.env.OPENAI_API_KEY_VOICE_TRANSCRIPTION || '',
  openaiApiKeyEmailAI: process.env.OPENAI_API_KEY_EMAIL_AI || '',
  openaiApiKeyMasterAI: process.env.OPENAI_API_KEY_MASTER_AI || '',
  openaiApiKeyBookkeeping: process.env.OPENAI_API_KEY_BOOKKEEPING || '',
  openaiApiKeyTaxManagement: process.env.OPENAI_API_KEY_TAX_MANAGEMENT || '',
  openaiApiKeyComplianceScanner: process.env.OPENAI_API_KEY_COMPLIANCE_SCANNER || '',
  openaiApiKeyLegalAid: process.env.OPENAI_API_KEY_LEGAL_AID || '',
  // Local LLM Configuration
  localLLMBaseUrl: process.env.LOCAL_LLM_BASE_URL || 'http://localhost:11434',
  localLLMApiKey: process.env.LOCAL_LLM_API_KEY || '',
  localLLMDefaultModel: process.env.LOCAL_LLM_DEFAULT_MODEL || 'llama2',
  localLLMEnabled: process.env.LOCAL_LLM_ENABLED === 'true',
  plaidClientId: process.env.PLAID_CLIENT_ID || '',
  plaidSecret: process.env.PLAID_SECRET || '',
  plaidEnv: process.env.PLAID_ENV || 'sandbox',
  sendgridApiKey: process.env.SENDGRID_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || 'info@servicedepartment.com',
  emailFromName: process.env.EMAIL_FROM_NAME || 'The Service Department',
  // Google OAuth
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/google/callback',
  googleRefreshToken: process.env.GOOGLE_REFRESH_TOKEN || '',
  googleCalendarId: process.env.GOOGLE_CALENDAR_ID || 'primary',
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || '',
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


