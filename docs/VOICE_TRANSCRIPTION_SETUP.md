# Voice Transcription Setup Guide

## API Key Configuration

The voice transcription feature uses OpenAI's Whisper API. You need to set the API key in your environment.

### Voice Transcription API Key

From your API keys file, use this key:

```
OPENAI_API_KEY_VOICE_TRANSCRIPTION=<REDACTED_OPENAI_API_KEY>
```

## Setup Instructions

### Option 1: Docker (Recommended)

1. Create or edit `.env` file in the project root
2. Add the voice transcription API key:
   ```bash
   OPENAI_API_KEY_VOICE_TRANSCRIPTION=<REDACTED_OPENAI_API_KEY>
   ```

3. Restart Docker containers:
   ```bash
   docker-compose restart backend
   ```

### Option 2: Direct Backend

1. Create or edit `backend/.env` file
2. Add the voice transcription API key (same as above)
3. Restart the backend server:
   ```bash
   cd backend
   npm run dev
   ```

## All API Keys (for reference)

If you want to set up all AI agents, add these to your `.env` file:

```bash
OPENAI_API_KEY_JOB_INTERPRETATION=<REDACTED_OPENAI_API_KEY>
OPENAI_API_KEY_IMAGE_ANALYSIS=<REDACTED_OPENAI_API_KEY>
OPENAI_API_KEY_OCR=<REDACTED_OPENAI_API_KEY>
OPENAI_API_KEY_BUSINESS_CARD=<REDACTED_OPENAI_API_KEY>
OPENAI_API_KEY_VOICE_TRANSCRIPTION=<REDACTED_OPENAI_API_KEY>
OPENAI_API_KEY_EMAIL_AI=<REDACTED_OPENAI_API_KEY>
```

## Verification

After setting up the API key, verify it's working:

1. Check the transcription status endpoint:
   ```bash
   curl http://localhost:4000/api/transcription/status
   ```

2. Should return:
   ```json
   {
     "data": {
       "voiceTranscription": true,
       "ocr": true
     }
   }
   ```

3. Test voice recording in the mobile app:
   - Go to a job detail screen
   - Tap the "Record" button
   - Record a voice note
   - The transcription should appear automatically

## Features

### Voice Recording Component

The `VoiceRecording` component is available in:
- **JobDetailScreen**: Record voice notes for existing jobs
- **CreateJobScreen**: Record voice notes while creating a new job

### Features:
- ✅ Record audio using device microphone
- ✅ Automatic transcription using OpenAI Whisper
- ✅ Real-time transcription display
- ✅ Editable transcription text
- ✅ Clear transcription option
- ✅ Duration tracking during recording
- ✅ Error handling with user-friendly messages

### Integration Points:

1. **Job Notes**: Voice notes are automatically appended to job notes with timestamps
2. **Job Interpretation AI**: Transcribed notes can be used with the Job Interpretation AI agent
3. **Photo Analysis**: Voice notes can complement photo analysis for comprehensive job understanding

## Troubleshooting

### "Voice transcription is not configured" Error

1. Verify the API key is set in `.env`:
   ```bash
   grep OPENAI_API_KEY_VOICE_TRANSCRIPTION .env
   ```

2. Restart the backend server/container

3. Check backend logs for API key loading:
   ```bash
   docker-compose logs backend | grep voice
   ```

### "Permission Required" Error

- Grant microphone permissions in your device settings
- On iOS: Settings > Privacy > Microphone > Enable for the app
- On Android: Settings > Apps > [App Name] > Permissions > Microphone

### Transcription Fails

- Check internet connection
- Verify API key is valid and has credits
- Check backend logs for detailed error messages
- Ensure audio file is under 25MB (Whisper limit)









