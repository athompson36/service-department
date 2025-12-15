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
import { calendarService, CalendarDay, CalendarWeek, CalendarMonth, CalendarEvent } from '../services/calendarService';
import { Job } from '../types';

type ViewMode = 'list' | 'day' | 'week' | 'month';

export default function ScheduleScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [daysToShow, setDaysToShow] = useState(7);
  
  // Calendar view data
  const [dayView, setDayView] = useState<CalendarDay | null>(null);
  const [weekView, setWeekView] = useState<CalendarWeek | null>(null);
  const [monthView, setMonthView] = useState<CalendarMonth | null>(null);

  const loadUpcomingJobs = useCallback(async () => {
    try {
      if (viewMode === 'list') {
        const data = await schedulingService.getUpcomingJobs({
          startDate: selectedDate.toISOString(),
          endDate: new Date(selectedDate.getTime() + daysToShow * 24 * 60 * 60 * 1000).toISOString(),
        });
        setJobs(data);
      } else if (viewMode === 'day') {
        const day = await calendarService.getDay(selectedDate.toISOString().split('T')[0]);
        setDayView(day);
        // Convert events to jobs format for compatibility
        const jobsFromEvents: Job[] = day.events.map(event => ({
          id: event.jobId,
          scheduledFor: event.startTime,
          scheduledDuration: event.duration,
          estimatedTravelTime: event.travelTime,
          jobNumber: event.jobNumber,
          customer: { name: event.customerName },
          jobSiteAddressLine1: event.location || '',
          city: '',
          state: '',
        } as Job));
        setJobs(jobsFromEvents);
      } else if (viewMode === 'week') {
        const weekStart = new Date(selectedDate);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start of week (Sunday)
        const week = await calendarService.getWeek(weekStart.toISOString().split('T')[0]);
        setWeekView(week);
        // Convert events to jobs format for compatibility
        const jobsFromEvents: Job[] = week.days.flatMap(day => 
          day.events.map(event => ({
            id: event.jobId,
            scheduledFor: event.startTime,
            scheduledDuration: event.duration,
            estimatedTravelTime: event.travelTime,
            jobNumber: event.jobNumber,
            customer: { name: event.customerName },
            jobSiteAddressLine1: event.location || '',
            city: '',
            state: '',
          } as Job))
        );
        setJobs(jobsFromEvents);
      } else if (viewMode === 'month') {
        const month = await calendarService.getMonth(
          selectedDate.getFullYear(),
          selectedDate.getMonth()
        );
        setMonthView(month);
        // Convert events to jobs format for compatibility
        const jobsFromEvents: Job[] = month.weeks.flatMap(week =>
          week.days.flatMap(day =>
            day.events.map(event => ({
              id: event.jobId,
              scheduledFor: event.startTime,
              scheduledDuration: event.duration,
              estimatedTravelTime: event.travelTime,
              jobNumber: event.jobNumber,
              customer: { name: event.customerName },
              jobSiteAddressLine1: event.location || '',
              city: '',
              state: '',
            } as Job))
          )
        );
        setJobs(jobsFromEvents);
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load schedule');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, daysToShow, viewMode]);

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
    if (viewMode === 'day') {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
    } else if (viewMode === 'week') {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
    } else if (viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
    } else {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? daysToShow : -daysToShow));
    }
    setSelectedDate(newDate);
    setLoading(true); // Trigger reload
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
          style={[styles.viewModeButton, viewMode === 'day' && styles.viewModeButtonActive]}
          onPress={() => {
            setViewMode('day');
          }}
        >
          <Text style={[styles.viewModeText, viewMode === 'day' && styles.viewModeTextActive]}>
            Day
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
          {viewMode === 'day' && (
            selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
          )}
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

      {viewMode === 'day' && dayView ? (
        <ScrollView
          style={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.daySection}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayHeaderTitle}>
                {new Date(dayView.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </Text>
              <View style={styles.dayStats}>
                <Text style={styles.dayJobCount}>{dayView.totalJobs} job{dayView.totalJobs !== 1 ? 's' : ''}</Text>
                <Text style={styles.dayDuration}>
                  {formatDuration(dayView.totalDuration)}
                </Text>
              </View>
            </View>
            {dayView.events.length > 0 ? (
              dayView.events
                .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
                .map((event) => (
                  <TouchableOpacity
                    key={event.id}
                    style={styles.jobCard}
                    onPress={() => navigation.navigate('JobDetail', { jobId: event.jobId })}
                  >
                    <View style={styles.jobHeader}>
                      <View style={styles.jobInfo}>
                        <Text style={styles.jobNumber}>
                          {event.jobNumber || event.title || 'New Job'}
                        </Text>
                        <Text style={styles.customerName}>
                          {event.customerName || 'Unknown Customer'}
                        </Text>
                      </View>
                      <View style={styles.timeBadge}>
                        <Text style={styles.timeText}>
                          {formatTime(event.startTime)}
                        </Text>
                        {event.endTime && (
                          <Text style={styles.timeTextSmall}>
                            - {formatTime(event.endTime)}
                          </Text>
                        )}
                      </View>
                    </View>
                    {event.location && (
                      <Text style={styles.jobAddress}>{event.location}</Text>
                    )}
                    {event.description && (
                      <Text style={styles.jobDescription}>{event.description}</Text>
                    )}
                    <View style={styles.jobMeta}>
                      {event.duration && (
                        <Text style={styles.metaText}>
                          ⏱️ {formatDuration(event.duration)}
                        </Text>
                      )}
                      {event.travelTime && (
                        <Text style={styles.metaText}>
                          🚗 {formatDuration(event.travelTime)} travel
                        </Text>
                      )}
                      {event.contactPhone && (
                        <Text style={styles.metaText}>
                          📞 {event.contactPhone}
                        </Text>
                      )}
                    </View>
                    <View style={styles.jobActions}>
                      <TouchableOpacity
                        style={styles.rescheduleButton}
                        onPress={() => navigation.navigate('ScheduleJob', { jobId: event.jobId })}
                      >
                        <Text style={styles.rescheduleButtonText}>Reschedule</Text>
                      </TouchableOpacity>
                      {event.status && (
                        <View style={[styles.statusBadge, styles[`status${event.status.charAt(0).toUpperCase() + event.status.slice(1)}` as keyof typeof styles] as any]}>
                          <Text style={styles.statusText}>{event.status}</Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                ))
            ) : (
              <View style={styles.emptyDay}>
                <Text style={styles.emptyDayText}>No jobs scheduled for this day</Text>
                <Text style={styles.emptyDaySubtext}>
                  Tap "Today" to return to the current date
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      ) : viewMode === 'month' && monthView ? (
        <ScrollView
          style={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {monthView.weeks.map((week, weekIndex) => (
            <View key={weekIndex} style={styles.weekContainer}>
              <View style={styles.weekHeader}>
                <Text style={styles.weekHeaderText}>
                  Week of {new Date(week.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </Text>
                <Text style={styles.weekJobCount}>{week.totalJobs} jobs</Text>
              </View>
              {week.days.map((day, dayIndex) => {
                const dayDate = new Date(day.date);
                const isToday = dayDate.toDateString() === new Date().toDateString();
                return (
                  <View key={dayIndex} style={styles.monthDay}>
                    <View style={[styles.monthDayHeader, isToday && styles.todayHeader]}>
                      <Text style={[styles.monthDayName, isToday && styles.todayText]}>
                        {dayDate.toLocaleDateString('en-US', { weekday: 'short' })}
                      </Text>
                      <Text style={[styles.monthDayNumber, isToday && styles.todayText]}>
                        {dayDate.getDate()}
                      </Text>
                      {day.totalJobs > 0 && (
                        <View style={styles.dayJobBadge}>
                          <Text style={styles.dayJobBadgeText}>{day.totalJobs}</Text>
                        </View>
                      )}
                    </View>
                    {day.events.length > 0 && (
                      <View style={styles.monthDayEvents}>
                        {day.events.slice(0, 3).map((event) => (
                          <TouchableOpacity
                            key={event.id}
                            style={styles.monthEventItem}
                            onPress={() => navigation.navigate('JobDetail', { jobId: event.jobId })}
                          >
                            <Text style={styles.monthEventTime}>
                              {formatTime(event.startTime)}
                            </Text>
                            <Text style={styles.monthEventTitle} numberOfLines={1}>
                              {event.title || event.jobNumber || 'Job'}
                            </Text>
                          </TouchableOpacity>
                        ))}
                        {day.events.length > 3 && (
                          <Text style={styles.moreEventsText}>
                            +{day.events.length - 3} more
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </ScrollView>
      ) : viewMode === 'week' && weekView ? (
        <ScrollView
          style={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {weekView.days.map((day, dayIndex) => {
            const dayDate = new Date(day.date);
            const isToday = dayDate.toDateString() === new Date().toDateString();
            return (
              <View key={dayIndex} style={styles.weekDaySection}>
                <View style={[styles.weekDayHeader, isToday && styles.todayHeader]}>
                  <View>
                    <Text style={[styles.weekDayName, isToday && styles.todayText]}>
                      {dayDate.toLocaleDateString('en-US', { weekday: 'long' })}
                    </Text>
                    <Text style={[styles.weekDayDate, isToday && styles.todayText]}>
                      {dayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                    </Text>
                  </View>
                  <View style={styles.weekDayStats}>
                    <Text style={styles.weekDayJobCount}>{day.totalJobs} jobs</Text>
                    <Text style={styles.weekDayDuration}>
                      {formatDuration(day.totalDuration)}
                    </Text>
                  </View>
                </View>
                {day.events.length > 0 ? (
                  day.events.map((event) => (
                    <TouchableOpacity
                      key={event.id}
                      style={styles.jobCard}
                      onPress={() => navigation.navigate('JobDetail', { jobId: event.jobId })}
                    >
                      <View style={styles.jobHeader}>
                        <View style={styles.jobInfo}>
                          <Text style={styles.jobNumber}>
                            {event.jobNumber || event.title || 'New Job'}
                          </Text>
                          <Text style={styles.customerName}>
                            {event.customerName || 'Unknown Customer'}
                          </Text>
                        </View>
                        <View style={styles.timeBadge}>
                          <Text style={styles.timeText}>
                            {formatTime(event.startTime)}
                          </Text>
                        </View>
                      </View>
                      {event.location && (
                        <Text style={styles.jobAddress}>{event.location}</Text>
                      )}
                      <View style={styles.jobMeta}>
                        {event.duration && (
                          <Text style={styles.metaText}>
                            ⏱️ {formatDuration(event.duration)}
                          </Text>
                        )}
                        {event.travelTime && (
                          <Text style={styles.metaText}>
                            🚗 {formatDuration(event.travelTime)} travel
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        style={styles.rescheduleButton}
                        onPress={() => navigation.navigate('ScheduleJob', { jobId: event.jobId })}
                      >
                        <Text style={styles.rescheduleButtonText}>Reschedule</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))
                ) : (
                  <Text style={styles.noJobsText}>No jobs scheduled</Text>
                )}
              </View>
            );
          })}
        </ScrollView>
      ) : (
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
      )}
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
  weekContainer: {
    marginBottom: 24,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 12,
  },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  weekHeaderText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  weekJobCount: {
    fontSize: 14,
    color: '#666',
  },
  weekDaySection: {
    marginBottom: 24,
  },
  weekDayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    padding: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  todayHeader: {
    backgroundColor: '#E3F2FD',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  weekDayName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  todayText: {
    color: '#007AFF',
  },
  weekDayDate: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  weekDayStats: {
    alignItems: 'flex-end',
  },
  weekDayJobCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  weekDayDuration: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  monthDay: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
  },
  monthDayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  monthDayName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginRight: 8,
    minWidth: 40,
  },
  monthDayNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginRight: 8,
  },
  dayJobBadge: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 'auto',
  },
  dayJobBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  monthDayEvents: {
    marginTop: 8,
  },
  monthEventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
    borderRadius: 6,
    marginBottom: 4,
  },
  monthEventTime: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '600',
    marginRight: 8,
    minWidth: 50,
  },
  monthEventTitle: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  moreEventsText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 4,
    textAlign: 'center',
  },
  noJobsText: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 16,
  },
  daySection: {
    padding: 16,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 2,
    borderBottomColor: '#007AFF',
  },
  dayHeaderTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
  },
  dayStats: {
    alignItems: 'flex-end',
  },
  dayJobCount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  dayDuration: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  emptyDay: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyDayText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptyDaySubtext: {
    fontSize: 14,
    color: '#666',
  },
  jobDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  jobActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusScheduled: {
    backgroundColor: '#E3F2FD',
  },
  statusWorking: {
    backgroundColor: '#F3E5F5',
  },
  statusComplete: {
    backgroundColor: '#E8F5E9',
  },
  statusCancelled: {
    backgroundColor: '#FFEBEE',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  timeTextSmall: {
    color: '#fff',
    fontSize: 11,
    marginTop: 2,
  },
});
