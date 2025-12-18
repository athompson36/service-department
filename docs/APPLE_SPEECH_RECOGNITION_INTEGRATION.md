# Apple Speech Recognition Integration Guide

## Overview

The voice transcription system has been updated to support Apple's built-in Speech Recognition with ChatGPT verification. This provides better accuracy and reduces costs compared to using Whisper for all transcriptions.

## Current Implementation

### Backend

1. **New Endpoint**: `POST /api/transcription/text`
   - Accepts text from Apple Speech Recognition
   - Verifies and improves the transcription using ChatGPT (email-ai agent)
   - Returns corrected and improved text

2. **Fallback**: `POST /api/transcription/audio`
   - Still available for non-Apple devices or when Apple transcription fails
   - Uses OpenAI Whisper API

### Mobile App

The mobile app currently uses server-based transcription (Whisper) as a fallback. To fully integrate Apple Speech Recognition:

1. **Install Required Library**:
   ```bash
   npm install @react-native-voice/voice
   # or
   yarn add @react-native-voice/voice
   ```

2. **Update VoiceRecording Component**:
   - Use `@react-native-voice/voice` to access iOS Speech Recognition
   - Send transcribed text to `/api/transcription/text` for ChatGPT verification
   - Fall back to `/api/transcription/audio` if Speech Recognition fails

## Implementation Steps

### Step 1: Install Voice Recognition Library

```bash
cd mobile
npm install @react-native-voice/voice
```

### Step 2: Update VoiceRecording Component

Replace the current `transcribeAudio` function with:

```typescript
import Voice from '@react-native-voice/voice';

const transcribeAudio = async (audioUri: string) => {
  setIsTranscribing(true);
  try {
    if (Platform.OS === 'ios') {
      // Use Apple Speech Recognition
      await Voice.start('en-US');
      
      Voice.onSpeechResults = async (e: any) => {
        const appleTranscription = e.value[0] || '';
        if (appleTranscription) {
          // Verify with ChatGPT
          const result = await transcriptionService.transcribeText(appleTranscription);
          setTranscription(prev => {
            const newText = prev ? `${prev}\n${result.text}` : result.text;
            if (onTranscriptionComplete) {
              onTranscriptionComplete(newText);
            }
            return newText;
          });
        }
      };
      
      Voice.onSpeechError = async (e: any) => {
        console.warn('Apple Speech Recognition failed, using server fallback');
        await transcribeAudioOnServer(audioUri);
      };
    } else {
      // Android or other platforms - use server transcription
      await transcribeAudioOnServer(audioUri);
    }
  } catch (error: any) {
    console.error('Transcription error:', error);
    await transcribeAudioOnServer(audioUri);
  } finally {
    setIsTranscribing(false);
    setRecordingDuration(0);
  }
};
```

### Step 3: Request Permissions

Add to `Info.plist` (iOS):
```xml
<key>NSSpeechRecognitionUsageDescription</key>
<string>We need access to speech recognition to transcribe your voice notes.</string>
<key>NSMicrophoneUsageDescription</key>
<string>We need access to your microphone to record voice notes.</string>
```

## Benefits

1. **Cost Savings**: Apple Speech Recognition is free, reducing OpenAI API costs
2. **Better Accuracy**: Apple's on-device recognition is highly accurate for common speech
3. **Faster**: On-device processing is faster than sending audio to a server
4. **Privacy**: Speech recognition happens on-device
5. **ChatGPT Verification**: Still uses ChatGPT to verify and improve transcriptions

## API Keys Updated

All API keys have been updated from `service-dep-docs/openAI API keys.txt`:
- ✅ Job Interpretation: gpt-4o
- ✅ Image Analysis: gpt-4o
- ✅ OCR: gpt-4o
- ✅ Business Card: gpt-4o
- ✅ Voice Transcription: whisper-1 (fallback only)
- ✅ Email AI: gpt-4o-mini

## Notes

- The email-ai agent (gpt-4o-mini) is used for transcription verification as it's cost-effective
- Whisper is still available as a fallback for non-Apple devices
- The system automatically falls back to Whisper if Apple Speech Recognition fails









