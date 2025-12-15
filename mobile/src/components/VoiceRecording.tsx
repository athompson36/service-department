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
} from 'react-native';
import { Audio } from 'expo-av';
import { transcriptionService, TranscriptionResult } from '../services/transcriptionService';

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
  const durationInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    requestPermissions();
    return () => {
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
      }
      stopRecording();
    };
  }, []);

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
      const { status } = await Audio.requestPermissionsAsync();
      setHasPermission(status === 'granted');
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Microphone permission is required to record voice notes.'
        );
      }
    } catch (error) {
      console.error('Error requesting audio permissions:', error);
      setHasPermission(false);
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
      setRecordingDuration(0);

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

      if (uri) {
        await transcribeAudio(uri);
      }
    } catch (error: any) {
      console.error('Failed to stop recording:', error);
      Alert.alert('Error', 'Failed to stop recording.');
    }
  };

  const transcribeAudio = async (audioUri: string) => {
    setIsTranscribing(true);
    try {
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
    } catch (error: any) {
      console.error('Transcription error:', error);
      const errorMessage = error.response?.data?.error?.message || error.message || 'Failed to transcribe audio. Please try again.';
      
      // Check if it's a configuration error
      if (errorMessage.includes('not configured') || errorMessage.includes('API key required')) {
        Alert.alert(
          'Transcription Not Configured',
          'Voice transcription requires an OpenAI API key to be configured on the server. Please contact your administrator to set up the voice-transcription agent.',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert(
          'Transcription Error',
          errorMessage
        );
      }
    } finally {
      setIsTranscribing(false);
      setRecordingDuration(0);
    }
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

