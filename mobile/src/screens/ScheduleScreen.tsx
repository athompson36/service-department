/**
 * Schedule Screen
 * Shows upcoming scheduled jobs in a calendar-like view with week/month navigation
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
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { schedulingService } from '../services/schedulingService';
import { Job } from '../types';

type ViewMode = 'list' | 'week' | 'month';

export default function ScheduleScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [daysToShow, setDaysToShow] = useState(7);

  const loadUpcomingJobs = useCallback(async () => {
    try {
      const data = await schedulingService.getUpcomingJobs({
        days: daysToShow,
      });
      // Filter jobs to only show those on or after selected date
      const filtered = data.filter((job) => {
        if (!job.scheduledFor) return false;
        const jobDate = new Date(job.scheduledFor);
        const selected = new Date(selectedDate);
        selected.setHours(0, 0, 0, 0);
        return jobDate >= selected;
      });
      setJobs(filtered);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load schedule');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, daysToShow]);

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

  const navigateDate = (direction: 'prev' | 'next') => {
    const newDate = new Date(selectedDate);
    if (viewMode === 'week') {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
    } else if (viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
    } else {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? daysToShow : -daysToShow));
    }
    setSelectedDate(newDate);
  };

  const goToToday = () => {
    setSelectedDate(new Date());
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
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>Schedule</Text>
          <TouchableOpacity
            style={styles.todayButton}
            onPress={goToToday}
          >
            <Text style={styles.todayButtonText}>Today</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSubtitle}>
          {jobs.length} job{jobs.length !== 1 ? 's' : ''} scheduled
        </Text>
      </View>

      {/* View Mode Selector */}
      <View style={styles.viewModeContainer}>
        <TouchableOpacity
          style={[styles.viewModeButton, viewMode === 'list' && styles.viewModeButtonActive]}
          onPress={() => {
            setViewMode('list');
            setDaysToShow(7);
          }}
        >
          <Text style={[styles.viewModeText, viewMode === 'list' && styles.viewModeTextActive]}>
            List
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.viewModeButton, viewMode === 'week' && styles.viewModeButtonActive]}
          onPress={() => {
            setViewMode('week');
            setDaysToShow(7);
          }}
        >
          <Text style={[styles.viewModeText, viewMode === 'week' && styles.viewModeTextActive]}>
            Week
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.viewModeButton, viewMode === 'month' && styles.viewModeButtonActive]}
          onPress={() => {
            setViewMode('month');
            setDaysToShow(30);
          }}
        >
          <Text style={[styles.viewModeText, viewMode === 'month' && styles.viewModeTextActive]}>
            Month
          </Text>
        </TouchableOpacity>
      </View>

      {/* Date Navigation */}
      <View style={styles.dateNavigation}>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => navigateDate('prev')}
        >
          <Text style={styles.navButtonText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.dateRangeText}>
          {viewMode === 'week' && (
            <>
              {new Date(selectedDate.getTime()).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} -{' '}
              {new Date(selectedDate.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </>
          )}
          {viewMode === 'month' && (
            selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          )}
          {viewMode === 'list' && (
            `Next ${daysToShow} days`
          )}
        </Text>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => navigateDate('next')}
        >
          <Text style={styles.navButtonText}>›</Text>
        </TouchableOpacity>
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
            <View style={styles.dateHeader}>
              <Text style={styles.dateHeaderText}>{dateKey}</Text>
              <Text style={styles.dateJobCount}>
                {groupedJobs[dateKey].length} job{groupedJobs[dateKey].length !== 1 ? 's' : ''}
              </Text>
            </View>
            {groupedJobs[dateKey]
              .sort((a, b) => {
                const timeA = a.scheduledFor ? new Date(a.scheduledFor).getTime() : 0;
                const timeB = b.scheduledFor ? new Date(b.scheduledFor).getTime() : 0;
                return timeA - timeB;
              })
              .map((job) => (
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
                  {job.scheduledFor && (
                    <TouchableOpacity
                      style={styles.rescheduleButton}
                      onPress={() => navigation.navigate('ScheduleJob', { jobId: job.id })}
                    >
                      <Text style={styles.rescheduleButtonText}>Reschedule</Text>
                    </TouchableOpacity>
                  )}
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
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  todayButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#007AFF',
  },
  todayButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  viewModeContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 8,
  },
  viewModeButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  viewModeButtonActive: {
    backgroundColor: '#007AFF',
  },
  viewModeText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  viewModeTextActive: {
    color: '#fff',
  },
  dateNavigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  navButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    minWidth: 40,
    alignItems: 'center',
  },
  navButtonText: {
    fontSize: 24,
    color: '#333',
    fontWeight: '600',
  },
  dateRangeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  list: {
    padding: 16,
  },
  dateSection: {
    marginBottom: 24,
  },
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingLeft: 4,
  },
  dateHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  dateJobCount: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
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
    marginBottom: 8,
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
  rescheduleButton: {
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#f0f0f0',
    alignSelf: 'flex-start',
  },
  rescheduleButtonText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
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
