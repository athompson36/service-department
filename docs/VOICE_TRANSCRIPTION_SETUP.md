# Voice Transcription Setup Guide

## API Key Configuration

The voice transcription feature uses OpenAI's Whisper API. You need to set the API key in your environment.

### Voice Transcription API Key

From your API keys file, use this key:

```
OPENAI_API_KEY_VOICE_TRANSCRIPTION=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
```

## Setup Instructions

### Option 1: Docker (Recommended)

1. Create or edit `.env` file in the project root
2. Add the voice transcription API key:
   ```bash
   OPENAI_API_KEY_VOICE_TRANSCRIPTION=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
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
OPENAI_API_KEY_JOB_INTERPRETATION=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
OPENAI_API_KEY_IMAGE_ANALYSIS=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
OPENAI_API_KEY_OCR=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
OPENAI_API_KEY_BUSINESS_CARD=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
OPENAI_API_KEY_VOICE_TRANSCRIPTION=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
OPENAI_API_KEY_EMAIL_AI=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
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









