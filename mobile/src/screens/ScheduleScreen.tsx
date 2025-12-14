/**
 * Schedule Screen
 * Shows upcoming scheduled jobs in a calendar-like view
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { schedulingService } from '../services/schedulingService';
import { Job } from '../types';

export default function ScheduleScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

  const loadUpcomingJobs = useCallback(async () => {
    try {
      const startDate = new Date(selectedDate);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(selectedDate);
      endDate.setDate(endDate.getDate() + 7); // Next 7 days

      const data = await schedulingService.getUpcomingJobs({
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      });
      setJobs(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load schedule');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadUpcomingJobs();
  }, [loadUpcomingJobs]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadUpcomingJobs();
  }, [loadUpcomingJobs]);

  const groupJobsByDate = (jobs: Job[]) => {
    const grouped: { [key: string]: Job[] } = {};
    jobs.forEach((job) => {
      if (job.scheduledFor) {
        const date = new Date(job.scheduledFor);
        const dateKey = date.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        if (!grouped[dateKey]) {
          grouped[dateKey] = [];
        }
        grouped[dateKey].push(job);
      }
    });
    return grouped;
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const formatDuration = (minutes?: number) => {
    if (!minutes) return '';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0 && mins > 0) {
      return `${hours}h ${mins}m`;
    } else if (hours > 0) {
      return `${hours}h`;
    } else {
      return `${mins}m`;
    }
  };

  const groupedJobs = groupJobsByDate(jobs);
  const sortedDates = Object.keys(groupedJobs).sort((a, b) => {
    return new Date(a).getTime() - new Date(b).getTime();
  });

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Upcoming Schedule</Text>
        <Text style={styles.headerSubtitle}>
          {jobs.length} job{jobs.length !== 1 ? 's' : ''} scheduled
        </Text>
      </View>

      <FlatList
        data={sortedDates}
        keyExtractor={(item) => item}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        renderItem={({ item: dateKey }) => (
          <View style={styles.dateSection}>
            <Text style={styles.dateHeader}>{dateKey}</Text>
            {groupedJobs[dateKey].map((job) => (
              <TouchableOpacity
                key={job.id}
                style={styles.jobCard}
                onPress={() => navigation.navigate('JobDetail', { jobId: job.id })}
              >
                <View style={styles.jobHeader}>
                  <View style={styles.jobInfo}>
                    <Text style={styles.jobNumber}>
                      {job.jobNumber || 'New Job'}
                    </Text>
                    <Text style={styles.customerName}>
                      {job.customer?.name || 'Unknown Customer'}
                    </Text>
                  </View>
                  <View style={styles.timeBadge}>
                    <Text style={styles.timeText}>
                      {formatTime(job.scheduledFor!)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.jobAddress}>
                  {job.jobSiteAddressLine1}, {job.city}, {job.state}
                </Text>
                <View style={styles.jobMeta}>
                  {job.scheduledDuration && (
                    <Text style={styles.metaText}>
                      ⏱️ {formatDuration(job.scheduledDuration)}
                    </Text>
                  )}
                  {job.estimatedTravelTime && (
                    <Text style={styles.metaText}>
                      🚗 {formatDuration(job.estimatedTravelTime)} travel
                    </Text>
                  )}
                  {job.calendarSyncStatus && (
                    <Text style={[
                      styles.metaText,
                      job.calendarSyncStatus === 'synced' && styles.syncedText,
                      job.calendarSyncStatus === 'error' && styles.errorText,
                    ]}>
                      📅 {job.calendarSyncStatus}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No scheduled jobs</Text>
            <Text style={styles.emptySubtext}>
              Schedule jobs from the job detail screen
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  list: {
    padding: 16,
  },
  dateSection: {
    marginBottom: 24,
  },
  dateHeader: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
    paddingLeft: 4,
  },
  jobCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  jobInfo: {
    flex: 1,
  },
  jobNumber: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  customerName: {
    fontSize: 14,
    color: '#666',
  },
  timeBadge: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  timeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  jobAddress: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  jobMeta: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  metaText: {
    fontSize: 12,
    color: '#999',
  },
  syncedText: {
    color: '#34C759',
  },
  errorText: {
    color: '#FF3B30',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
  },
});


