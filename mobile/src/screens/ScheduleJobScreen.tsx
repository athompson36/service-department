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
  Platform,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { schedulingService, ScheduleJobData, ConflictCheck } from '../services/schedulingService';
import { jobService } from '../services/jobService';
import { Job } from '../types';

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

  const handleCheckConflicts = async (): Promise<boolean> => {
    if (!checkConflicts) return true; // If not checking, assume no conflicts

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
        return false; // Has conflicts
      }
      return true; // No conflicts
    } catch (error: any) {
      Alert.alert('Error', 'Failed to check conflicts');
      return false; // Error checking, don't proceed
    } finally {
      setCheckingConflicts(false);
    }
  };

  const handleSchedule = async (checkConflictsFirst: boolean = true) => {
    if (checkConflictsFirst && checkConflicts) {
      const noConflicts = await handleCheckConflicts();
      if (!noConflicts) {
        return; // Conflicts found, user will decide via alert
      }
      // No conflicts, proceed to schedule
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

  const onDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (selectedDate) {
      // Preserve the time when changing date
      const newDate = new Date(selectedDate);
      newDate.setHours(scheduledDate.getHours());
      newDate.setMinutes(scheduledDate.getMinutes());
      setScheduledDate(newDate);
    }
    if (Platform.OS === 'ios') {
      // On iOS, keep picker open for continuous selection
    }
  };

  const onTimeChange = (event: any, selectedTime?: Date) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(false);
    }
    if (selectedTime) {
      // Preserve the date when changing time
      const newDate = new Date(scheduledDate);
      newDate.setHours(selectedTime.getHours());
      newDate.setMinutes(selectedTime.getMinutes());
      setScheduledDate(newDate);
    }
    if (Platform.OS === 'ios') {
      // On iOS, keep picker open for continuous selection
    }
  };

  const quickScheduleOptions = [
    { label: 'Today', hours: 0 },
    { label: 'Tomorrow', hours: 24 },
    { label: 'Next Week', hours: 168 },
  ];

  const quickTimeOptions = [
    { label: '8:00 AM', hours: 8, minutes: 0 },
    { label: '9:00 AM', hours: 9, minutes: 0 },
    { label: '10:00 AM', hours: 10, minutes: 0 },
    { label: '1:00 PM', hours: 13, minutes: 0 },
    { label: '2:00 PM', hours: 14, minutes: 0 },
    { label: '3:00 PM', hours: 15, minutes: 0 },
  ];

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
        
        {/* Quick Date Options */}
        <View style={styles.quickOptions}>
          <Text style={styles.quickOptionsLabel}>Quick Date:</Text>
          <View style={styles.quickOptionsRow}>
            {quickScheduleOptions.map((option) => (
              <TouchableOpacity
                key={option.label}
                style={styles.quickOption}
                onPress={() => {
                  const newDate = new Date();
                  newDate.setDate(newDate.getDate() + option.hours / 24);
                  newDate.setHours(scheduledDate.getHours());
                  newDate.setMinutes(scheduledDate.getMinutes());
                  setScheduledDate(newDate);
                }}
              >
                <Text style={styles.quickOptionText}>{option.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Date Picker */}
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setShowDatePicker(true)}
        >
          <Text style={styles.pickerLabel}>Date</Text>
          <Text style={styles.pickerValue}>{formatDate(scheduledDate)}</Text>
        </TouchableOpacity>

        {showDatePicker && (
          <View style={styles.pickerContainer}>
            <DateTimePicker
              value={scheduledDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onDateChange}
              minimumDate={new Date()}
            />
            {Platform.OS === 'ios' && (
              <TouchableOpacity
                style={styles.pickerDoneButton}
                onPress={() => setShowDatePicker(false)}
              >
                <Text style={styles.pickerDoneButtonText}>Done</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Quick Time Options */}
        <View style={styles.quickOptions}>
          <Text style={styles.quickOptionsLabel}>Quick Time:</Text>
          <View style={styles.quickOptionsRow}>
            {quickTimeOptions.map((option) => (
              <TouchableOpacity
                key={option.label}
                style={styles.quickOption}
                onPress={() => {
                  const newDate = new Date(scheduledDate);
                  newDate.setHours(option.hours);
                  newDate.setMinutes(option.minutes);
                  setScheduledDate(newDate);
                }}
              >
                <Text style={styles.quickOptionText}>{option.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Time Picker */}
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setShowTimePicker(true)}
        >
          <Text style={styles.pickerLabel}>Time</Text>
          <Text style={styles.pickerValue}>{formatTime(scheduledDate)}</Text>
        </TouchableOpacity>

        {showTimePicker && (
          <View style={styles.pickerContainer}>
            <DateTimePicker
              value={scheduledDate}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onTimeChange}
              is24Hour={false}
            />
            {Platform.OS === 'ios' && (
              <TouchableOpacity
                style={styles.pickerDoneButton}
                onPress={() => setShowTimePicker(false)}
              >
                <Text style={styles.pickerDoneButtonText}>Done</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Selected Date/Time Summary */}
        <View style={styles.summaryBox}>
          <Text style={styles.summaryText}>
            📅 {formatDate(scheduledDate)} at {formatTime(scheduledDate)}
          </Text>
        </View>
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

        <View style={styles.durationPresets}>
          <Text style={styles.presetLabel}>Quick Presets:</Text>
          <View style={styles.presetRow}>
            {[30, 60, 120, 180, 240].map((mins) => (
              <TouchableOpacity
                key={mins}
                style={[styles.presetButton, duration === mins && styles.presetButtonActive]}
                onPress={() => setDuration(mins)}
              >
                <Text style={[styles.presetButtonText, duration === mins && styles.presetButtonTextActive]}>
                  {Math.floor(mins / 60)}h {mins % 60 > 0 ? `${mins % 60}m` : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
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

        <View style={styles.travelPresets}>
          <Text style={styles.presetLabel}>Quick Presets:</Text>
          <View style={styles.presetRow}>
            {[0, 15, 30, 45, 60].map((mins) => (
              <TouchableOpacity
                key={mins}
                style={[styles.presetButton, travelTime === mins && styles.presetButtonActive]}
                onPress={() => setTravelTime(mins)}
              >
                <Text style={[styles.presetButtonText, travelTime === mins && styles.presetButtonTextActive]}>
                  {mins}m
                </Text>
              </TouchableOpacity>
            ))}
          </View>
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
            <Text style={styles.switchText}>Sync to Google Calendar (Optional)</Text>
            <Text style={styles.switchDescription}>
              Optionally sync to external calendar. All scheduling data is saved to your database regardless.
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
              <TouchableOpacity
                style={styles.viewJobButton}
                onPress={() => {
                  // Navigate to conflicting job
                  navigation.navigate('JobDetail', { jobId: conflict.jobId });
                }}
              >
                <Text style={styles.viewJobButtonText}>View Job</Text>
              </TouchableOpacity>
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
  quickOptions: {
    marginBottom: 16,
  },
  quickOptionsLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  quickOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  quickOptionText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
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
  pickerContainer: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
  },
  pickerDoneButton: {
    marginTop: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#007AFF',
  },
  pickerDoneButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  summaryBox: {
    backgroundColor: '#E3F2FD',
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  summaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1976D2',
    textAlign: 'center',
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
  durationPresets: {
    marginBottom: 16,
  },
  travelPresets: {
    marginBottom: 8,
  },
  presetLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  presetButtonActive: {
    backgroundColor: '#007AFF',
  },
  presetButtonText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  presetButtonTextActive: {
    color: '#fff',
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
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#ffc107',
  },
  conflictText: {
    fontSize: 14,
    color: '#856404',
    marginBottom: 8,
  },
  viewJobButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#856404',
    alignSelf: 'flex-start',
  },
  viewJobButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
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
});
