/**
 * Schedule Job Screen
 * Schedule a job with date/time picker and conflict checking
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Switch,
  TextInput,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { schedulingService, ScheduleJobData, ConflictCheck } from '../services/schedulingService';
import { jobService } from '../services/jobService';
import { Job } from '../types';
// Note: DateTimePicker requires @react-native-community/datetimepicker package
// Install with: npm install @react-native-community/datetimepicker
// For now, using placeholder modals instead of native pickers
// @ts-ignore - Optional dependency
// import DateTimePicker from '@react-native-community/datetimepicker';

export default function ScheduleJobScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { jobId } = route.params as { jobId: string };

  const [loading, setLoading] = useState(false);
  const [checkingConflicts, setCheckingConflicts] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [conflicts, setConflicts] = useState<ConflictCheck | null>(null);

  const [scheduledDate, setScheduledDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [duration, setDuration] = useState(120); // Default 2 hours
  const [travelTime, setTravelTime] = useState(30); // Default 30 minutes
  const [syncToCalendar, setSyncToCalendar] = useState(false);
  const [checkConflicts, setCheckConflicts] = useState(true);

  useEffect(() => {
    loadJob();
  }, [jobId]);

  const loadJob = async () => {
    try {
      const data = await jobService.getJob(jobId);
      setJob(data);
      if (data.scheduledFor) {
        setScheduledDate(new Date(data.scheduledFor));
      }
      if (data.scheduledDuration) {
        setDuration(data.scheduledDuration);
      }
      if (data.estimatedTravelTime) {
        setTravelTime(data.estimatedTravelTime);
      }
    } catch (error: any) {
      Alert.alert('Error', 'Failed to load job');
    }
  };

  const handleCheckConflicts = async () => {
    if (!checkConflicts) return;

    setCheckingConflicts(true);
    try {
      const conflictCheck = await schedulingService.checkConflicts(
        jobId,
        scheduledDate.toISOString(),
        duration
      );
      setConflicts(conflictCheck);
      if (conflictCheck.hasConflict) {
        Alert.alert(
          'Scheduling Conflicts Detected',
          conflictCheck.conflicts.map((c) => c.message).join('\n\n'),
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Schedule Anyway',
              style: 'destructive',
              onPress: () => handleSchedule(false),
            },
          ]
        );
      }
    } catch (error: any) {
      Alert.alert('Error', 'Failed to check conflicts');
    } finally {
      setCheckingConflicts(false);
    }
  };

  const handleSchedule = async (checkConflictsFirst: boolean = true) => {
    if (checkConflictsFirst && checkConflicts) {
      await handleCheckConflicts();
      return;
    }

    setLoading(true);
    try {
      const scheduleData: ScheduleJobData = {
        scheduledFor: scheduledDate.toISOString(),
        duration: Number(duration),
        estimatedTravelTime: Number(travelTime),
        syncToCalendar: Boolean(syncToCalendar),
        checkConflicts: Boolean(checkConflicts && !checkConflictsFirst),
      };

      const result = await schedulingService.scheduleJob(jobId, scheduleData);
      
      Alert.alert('Success', 'Job scheduled successfully', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error: any) {
      if (error.response?.status === 409) {
        // Conflict error
        const conflictData = error.response.data;
        Alert.alert(
          'Scheduling Conflicts',
          conflictData.error?.conflicts?.map((c: any) => c.message).join('\n\n') || 'Conflicts detected',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Schedule Anyway',
              style: 'destructive',
              onPress: () => handleSchedule(false),
            },
          ]
        );
      } else {
        Alert.alert(
          'Error',
          error.response?.data?.error?.message || 'Failed to schedule job'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <ScrollView style={styles.container}>
      {job && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Job Information</Text>
          <Text style={styles.text}>Job: {job.jobNumber || 'New'}</Text>
          <Text style={styles.text}>Customer: {job.customer?.name || 'Unknown'}</Text>
          <Text style={styles.text}>
            Address: {job.jobSiteAddressLine1}, {job.city}, {job.state}
          </Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Schedule Date & Time</Text>
        
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setShowDatePicker(true)}
        >
          <Text style={styles.pickerLabel}>Date</Text>
          <Text style={styles.pickerValue}>{formatDate(scheduledDate)}</Text>
        </TouchableOpacity>

        {showDatePicker && (
          <View style={styles.pickerModal}>
            <Text style={styles.pickerModalText}>
              Date picker will appear here. Install @react-native-community/datetimepicker for native picker.
            </Text>
            <TouchableOpacity
              style={styles.pickerModalButton}
              onPress={() => setShowDatePicker(false)}
            >
              <Text style={styles.pickerModalButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={styles.picker}
          onPress={() => setShowTimePicker(true)}
        >
          <Text style={styles.pickerLabel}>Time</Text>
          <Text style={styles.pickerValue}>{formatTime(scheduledDate)}</Text>
        </TouchableOpacity>

        {showTimePicker && (
          <View style={styles.pickerModal}>
            <Text style={styles.pickerModalText}>
              Time picker will appear here. Install @react-native-community/datetimepicker for native picker.
            </Text>
            <TouchableOpacity
              style={styles.pickerModalButton}
              onPress={() => setShowTimePicker(false)}
            >
              <Text style={styles.pickerModalButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Duration & Travel</Text>
        
        <View style={styles.inputRow}>
          <Text style={styles.label}>Job Duration (minutes)</Text>
          <TextInput
            style={styles.numberInput}
            value={duration.toString()}
            onChangeText={(text) => setDuration(parseInt(text) || 0)}
            keyboardType="numeric"
          />
        </View>

        <View style={styles.inputRow}>
          <Text style={styles.label}>Travel Time (minutes)</Text>
          <TextInput
            style={styles.numberInput}
            value={travelTime.toString()}
            onChangeText={(text) => setTravelTime(parseInt(text) || 0)}
            keyboardType="numeric"
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Options</Text>
        
        <View style={styles.switchRow}>
          <View style={styles.switchLabel}>
            <Text style={styles.switchText}>Check for Conflicts</Text>
            <Text style={styles.switchDescription}>
              Warn about overlapping jobs or travel time conflicts
            </Text>
          </View>
          <Switch value={checkConflicts} onValueChange={setCheckConflicts} />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchLabel}>
            <Text style={styles.switchText}>Sync to Calendar</Text>
            <Text style={styles.switchDescription}>
              Add this job to your Google Calendar
            </Text>
          </View>
          <Switch value={syncToCalendar} onValueChange={setSyncToCalendar} />
        </View>
      </View>

      {conflicts && conflicts.hasConflict && (
        <View style={styles.conflictSection}>
          <Text style={styles.conflictTitle}>⚠️ Conflicts Detected</Text>
          {conflicts.conflicts.map((conflict, index) => (
            <View key={index} style={styles.conflictItem}>
              <Text style={styles.conflictText}>{conflict.message}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        {checkConflicts && (
          <TouchableOpacity
            style={[styles.button, styles.checkButton]}
            onPress={handleCheckConflicts}
            disabled={checkingConflicts}
          >
            {checkingConflicts ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Check Conflicts</Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.button, styles.scheduleButton, loading && styles.buttonDisabled]}
          onPress={() => handleSchedule(true)}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Schedule Job</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  text: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  picker: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  pickerLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  pickerValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  label: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  numberInput: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    width: 100,
    fontSize: 16,
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  switchLabel: {
    flex: 1,
    marginRight: 16,
  },
  switchText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  switchDescription: {
    fontSize: 14,
    color: '#666',
  },
  conflictSection: {
    backgroundColor: '#fff3cd',
    padding: 16,
    margin: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  conflictTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#856404',
    marginBottom: 12,
  },
  conflictItem: {
    marginBottom: 8,
  },
  conflictText: {
    fontSize: 14,
    color: '#856404',
  },
  actions: {
    padding: 20,
    gap: 12,
  },
  button: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  checkButton: {
    backgroundColor: '#FF9500',
  },
  scheduleButton: {
    backgroundColor: '#007AFF',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  pickerModal: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 8,
    marginTop: 8,
  },
  pickerModalText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  pickerModalButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  pickerModalButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

