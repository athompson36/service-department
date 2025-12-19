/**
 * Voice Recording Component
 * Records audio and displays transcription
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Platform,
} from 'react-native';
import { Audio } from 'expo-av';
import { transcriptionService, TranscriptionResult } from '../services/transcriptionService';
import { transcribeWithRetry } from '../services/enhancedTranscriptionService';

// Conditionally import Voice - only available in development builds, not Expo Go
// Use lazy loading to avoid crashes in Expo Go
let Voice: any = null;
let voiceModuleChecked = false;

// Check if we're in Expo Go (where native modules don't work)
const isExpoGo = (): boolean => {
  try {
    // Expo Go has Constants.expoConfig, development builds don't
    const Constants = require('expo-constants');
    // In Expo Go, Constants.executionEnvironment === 'storeClient'
    // In development builds, it's 'standalone' or 'bare'
    return Constants.executionEnvironment === 'storeClient';
  } catch {
    // If we can't determine, assume we're not in Expo Go
    return false;
  }
};

const getVoiceModule = (): any => {
  if (voiceModuleChecked) {
    return Voice;
  }
  
  voiceModuleChecked = true;
  
  // Don't try to load in Expo Go - native modules won't work there
  if (isExpoGo()) {
    console.log('[VoiceRecording] Running in Expo Go - Voice module not available. Using server transcription.');
    Voice = null;
    return Voice;
  }
  
  // Try to require the module - only in development builds
  try {
    const VoiceModule = require('@react-native-voice/voice');
    Voice = VoiceModule.default || VoiceModule;
    
    // Verify it has the methods we need
    if (Voice && typeof Voice.start === 'function' && typeof Voice.stop === 'function') {
      console.log('[VoiceRecording] @react-native-voice/voice loaded successfully');
      return Voice;
    }
  } catch (error: any) {
    // Module not available - fall back to server transcription
    console.log('[VoiceRecording] @react-native-voice/voice not available. Using server transcription.');
    Voice = null;
  }
  
  return Voice;
};

export interface VoiceRecordingProps {
  onTranscriptionComplete?: (transcription: string) => void;
  onTranscriptionChange?: (transcription: string) => void;
  initialTranscription?: string;
  placeholder?: string;
  showTextInput?: boolean;
}

export default function VoiceRecording({
  onTranscriptionComplete,
  onTranscriptionChange,
  initialTranscription = '',
  placeholder = 'Tap to record voice notes...',
  showTextInput = true,
}: VoiceRecordingProps) {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcription, setTranscription] = useState<string>(initialTranscription);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [hasSpeechPermission, setHasSpeechPermission] = useState<boolean | null>(null);
  const durationInterval = useRef<NodeJS.Timeout | null>(null);
  const voiceRecognitionActive = useRef<boolean>(false);
  const isRecordingRef = useRef<boolean>(false);

  useEffect(() => {
    requestPermissions();
    // Only setup voice recognition if Voice module is available
    // This prevents crashes in Expo Go
    try {
      setupVoiceRecognition();
    } catch (error: any) {
      console.log('[VoiceRecording] Voice recognition setup skipped (not available in Expo Go)');
    }
    return () => {
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
      }
      stopRecording();
      cleanupVoiceRecognition();
    };
  }, []);

  const setupVoiceRecognition = () => {
    const VoiceModule = getVoiceModule();
    if (Platform.OS === 'ios' && VoiceModule) {
      VoiceModule.onSpeechStart = () => {
        console.log('[VoiceRecording] Speech recognition started');
      };
      
      VoiceModule.onSpeechEnd = () => {
        console.log('[VoiceRecording] Speech recognition ended');
        voiceRecognitionActive.current = false;
      };
      
      VoiceModule.onSpeechError = async (e: any) => {
        console.warn('[VoiceRecording] Speech recognition error:', e);
        voiceRecognitionActive.current = false;
      };
      
      VoiceModule.onSpeechResults = async (e: any) => {
        if (e.value && e.value.length > 0) {
          const appleTranscription = e.value[0];
          console.log('[VoiceRecording] Apple transcription received:', appleTranscription);
          
          // Only process if we're not currently recording (i.e., after stop)
          if (!isRecordingRef.current && voiceRecognitionActive.current) {
            voiceRecognitionActive.current = false;
            setIsTranscribing(true);
            
            // Verify with ChatGPT
            try {
              const result = await transcriptionService.transcribeText(appleTranscription);
              const verifiedText = result.text || appleTranscription;
              
              setTranscription(prev => {
                const newText = prev ? `${prev}\n${verifiedText}` : verifiedText;
                if (onTranscriptionComplete) {
                  onTranscriptionComplete(newText);
                }
                return newText;
              });
            } catch (error: any) {
              console.error('[VoiceRecording] ChatGPT verification error:', error);
              // Use Apple transcription as-is if verification fails
              setTranscription(prev => {
                const newText = prev ? `${prev}\n${appleTranscription}` : appleTranscription;
                if (onTranscriptionComplete) {
                  onTranscriptionComplete(newText);
                }
                return newText;
              });
            } finally {
              setIsTranscribing(false);
              setRecordingDuration(0);
            }
          }
        }
      };
    }
  };

  const cleanupVoiceRecognition = () => {
    const VoiceModule = getVoiceModule();
    if (Platform.OS === 'ios' && VoiceModule && voiceRecognitionActive.current) {
      VoiceModule.stop().catch(() => {});
      VoiceModule.cancel().catch(() => {});
      voiceRecognitionActive.current = false;
    }
  };

  useEffect(() => {
    setTranscription(initialTranscription);
  }, [initialTranscription]);

  useEffect(() => {
    if (onTranscriptionChange) {
      onTranscriptionChange(transcription);
    }
  }, [transcription, onTranscriptionChange]);

  const requestPermissions = async () => {
    try {
      // Request microphone permission
      const { status: audioStatus } = await Audio.requestPermissionsAsync();
      setHasPermission(audioStatus === 'granted');
      
      // Request speech recognition permission (iOS only, if Voice is available)
      const VoiceModule = getVoiceModule();
      if (Platform.OS === 'ios' && VoiceModule) {
        try {
          const speechStatus = await VoiceModule.requestSpeechRecognitionAuthorization();
          setHasSpeechPermission(speechStatus === 'authorized');
          
          if (speechStatus !== 'authorized') {
            console.warn('[VoiceRecording] Speech recognition permission not granted:', speechStatus);
          }
        } catch (speechError: any) {
          console.error('[VoiceRecording] Error requesting speech permission:', speechError);
          setHasSpeechPermission(false);
        }
      } else {
        // Android doesn't need separate speech permission, or Voice not available
        setHasSpeechPermission(Platform.OS !== 'ios' || !VoiceModule);
      }
      
      if (audioStatus !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Microphone permission is required to record voice notes.'
        );
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
      setHasPermission(false);
      setHasSpeechPermission(false);
    }
  };

  const startRecording = async () => {
    if (!hasPermission) {
      await requestPermissions();
      if (!hasPermission) {
        return;
      }
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setRecording(newRecording);
      setIsRecording(true);
      isRecordingRef.current = true;
      setRecordingDuration(0);

      // Start Apple Speech Recognition on iOS (if Voice is available)
      const VoiceModule = getVoiceModule();
      if (Platform.OS === 'ios' && VoiceModule && hasSpeechPermission) {
        try {
          await VoiceModule.start('en-US');
          voiceRecognitionActive.current = true;
          console.log('[VoiceRecording] Started Apple Speech Recognition');
        } catch (voiceError: any) {
          console.warn('[VoiceRecording] Failed to start voice recognition:', voiceError);
          // Continue with audio recording even if voice recognition fails
        }
      }

      // Start duration timer
      durationInterval.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (error: any) {
      console.error('Failed to start recording:', error);
      Alert.alert('Error', 'Failed to start recording. Please try again.');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    try {
      setIsRecording(false);
      isRecordingRef.current = false;
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
        durationInterval.current = null;
      }

      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });

      const uri = recording.getURI();
      setRecording(null);

      // Stop Apple Speech Recognition if active (and Voice is available)
      let usingVoiceRecognition = false;
      const VoiceModule = getVoiceModule();
      if (Platform.OS === 'ios' && VoiceModule && voiceRecognitionActive.current && uri) {
        try {
          await VoiceModule.stop();
          console.log('[VoiceRecording] Stopped Apple Speech Recognition, waiting for results...');
          // VoiceModule.onSpeechResults will handle the transcription
          setIsTranscribing(true);
          usingVoiceRecognition = true;
          
          // Store uri in a variable accessible to the timeout
          const audioUri = uri;
          
          // Set a timeout in case Voice doesn't call onSpeechResults
          setTimeout(() => {
            if (voiceRecognitionActive.current) {
              console.warn('[VoiceRecording] Voice recognition timeout, falling back to server transcription');
              voiceRecognitionActive.current = false;
              transcribeAudio(audioUri);
            }
          }, 5000); // 5 second timeout
        } catch (voiceError: any) {
          console.warn('[VoiceRecording] Error stopping voice recognition:', voiceError);
          voiceRecognitionActive.current = false;
          // Fall through to server transcription
        }
      }

      // Only use server transcription if voice recognition didn't work or isn't available
      if (!usingVoiceRecognition && uri) {
        await transcribeAudio(uri);
      }
    } catch (error: any) {
      console.error('Failed to stop recording:', error);
      Alert.alert('Error', 'Failed to stop recording.');
      setIsTranscribing(false);
    }
  };

  const transcribeAudio = async (audioUri: string) => {
    // This function is called as a fallback if Voice recognition didn't provide results
    setIsTranscribing(true);
    try {
      await transcribeAudioOnServer(audioUri);
    } catch (error: any) {
      console.error('Transcription error:', error);
      const errorMessage = error.response?.data?.error?.message || error.message || 'Failed to transcribe audio. Please try again.';
      Alert.alert('Transcription Error', errorMessage);
    } finally {
      setIsTranscribing(false);
      setRecordingDuration(0);
    }
  };

  const transcribeAudioOnServer = async (audioUri: string) => {
    // Use server-based transcription (Whisper fallback)
    const result = await transcriptionService.transcribeAudio(audioUri, {
      responseFormat: 'verbose_json',
    });

    const transcribedText = result.text || '';
    setTranscription(prev => {
      const newText = prev ? `${prev}\n${transcribedText}` : transcribedText;
      if (onTranscriptionComplete) {
        onTranscriptionComplete(newText);
      }
      return newText;
    });
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleClear = () => {
    Alert.alert(
      'Clear Transcription',
      'Are you sure you want to clear the transcription?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            setTranscription('');
            if (onTranscriptionComplete) {
              onTranscriptionComplete('');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.recordingControls}>
        <TouchableOpacity
          style={[
            styles.recordButton,
            isRecording && styles.recordButtonActive,
            (!hasPermission || isTranscribing) && styles.recordButtonDisabled,
          ]}
          onPress={isRecording ? stopRecording : startRecording}
          disabled={!hasPermission || isTranscribing}
        >
          {isTranscribing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.recordButtonText}>
              {isRecording ? '⏹ Stop' : '🎤 Record'}
            </Text>
          )}
        </TouchableOpacity>

        {isRecording && (
          <View style={styles.recordingInfo}>
            <View style={styles.recordingIndicator} />
            <Text style={styles.recordingDuration}>
              {formatDuration(recordingDuration)}
            </Text>
          </View>
        )}

        {transcription && !isRecording && !isTranscribing && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={handleClear}
          >
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {showTextInput && (
        <TextInput
          style={styles.transcriptionInput}
          value={transcription}
          onChangeText={setTranscription}
          placeholder={placeholder}
          placeholderTextColor="#999"
          multiline
          textAlignVertical="top"
          editable={!isTranscribing}
        />
      )}

      {isTranscribing && (
        <View style={styles.transcribingContainer}>
          <ActivityIndicator size="small" color="#007AFF" />
          <Text style={styles.transcribingText}>Transcribing audio...</Text>
        </View>
      )}

      {transcription && !showTextInput && (
        <View style={styles.transcriptionDisplay}>
          <Text style={styles.transcriptionText}>{transcription}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  recordingControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  recordButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordButtonActive: {
    backgroundColor: '#FF3B30',
  },
  recordButtonDisabled: {
    opacity: 0.5,
  },
  recordButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  recordingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordingIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF3B30',
  },
  recordingDuration: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF3B30',
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#f0f0f0',
  },
  clearButtonText: {
    color: '#FF3B30',
    fontSize: 14,
    fontWeight: '500',
  },
  transcriptionInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fff',
    minHeight: 100,
    maxHeight: 200,
  },
  transcriptionDisplay: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#f9f9f9',
    minHeight: 60,
  },
  transcriptionText: {
    fontSize: 16,
    color: '#333',
    lineHeight: 24,
  },
  transcribingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    marginTop: 8,
  },
  transcribingText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#666',
  },
});

