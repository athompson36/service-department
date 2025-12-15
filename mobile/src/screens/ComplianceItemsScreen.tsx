/**
 * Compliance Items Screen
 * List all compliance items with upcoming deadlines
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
import { complianceService, ComplianceItem, ComplianceReminder } from '../services/complianceService';
import { notificationService } from '../services/notificationService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function ComplianceItemsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [items, setItems] = useState<ComplianceReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'all' | 'upcoming'>('upcoming');
  const [filterType, setFilterType] = useState<string | undefined>();
  const [types, setTypes] = useState<string[]>([]);
  const [summary, setSummary] = useState<{
    count: number;
    critical: number;
    warning: number;
    info: number;
  } | null>(null);
  const [refreshingNotifications, setRefreshingNotifications] = useState(false);

  const refreshNotifications = useCallback(async () => {
    try {
      setRefreshingNotifications(true);
      const count = await notificationService.scheduleComplianceReminders();
      if (count > 0) {
        Alert.alert('Success', `Scheduled ${count} compliance reminder notifications`);
      }
    } catch (error: any) {
      Alert.alert('Error', 'Failed to refresh notifications');
    } finally {
      setRefreshingNotifications(false);
    }
  }, []);

  useEffect(() => {
    loadComplianceItems();
    loadTypes();
  }, [viewMode]);

  useEffect(() => {
    // Refresh notifications when screen is focused
    const unsubscribe = navigation.addListener('focus', () => {
      refreshNotifications();
    });
    return unsubscribe;
  }, [navigation, refreshNotifications]);

  const loadTypes = async () => {
    try {
      const data = await complianceService.getComplianceTypes();
      setTypes(data);
    } catch (error) {
      // Silently fail - types are optional
      console.error('Failed to load compliance types:', error);
    }
  };

  const loadComplianceItems = useCallback(async () => {
    try {
      setLoading(true);
      
      if (viewMode === 'upcoming') {
        // Load upcoming items with reminders
        const response = await complianceService.getUpcomingComplianceItems({
          daysAhead: 90,
        });
        setItems(response.data);
        setSummary(response.summary);
      } else {
        // Load all items
        const data = await complianceService.getComplianceItems({
          includeExpired: false,
          type: filterType,
        });
        // Convert to reminder format for consistency
        const reminders: ComplianceReminder[] = data.map(item => {
          const expiresOn = new Date(item.expiresOn);
          const now = new Date();
          const daysUntilExpiry = Math.ceil((expiresOn.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          
          let reminderLevel: 'critical' | 'warning' | 'info' = 'info';
          if (daysUntilExpiry <= 30) {
            reminderLevel = 'critical';
          } else if (daysUntilExpiry <= 60) {
            reminderLevel = 'warning';
          }

          return {
            item,
            daysUntilExpiry,
            reminderLevel,
            nextReminderDate: null,
          };
        });
        setItems(reminders);
        setSummary(null);
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load compliance items');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [viewMode, filterType]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadComplianceItems();
  }, [loadComplianceItems]);

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getReminderColor = (level: string): string => {
    const colors: Record<string, string> = {
      critical: '#FF3B30',
      warning: '#FF9500',
      info: '#007AFF',
    };
    return colors[level] || '#8E8E93';
  };

  const getReminderLabel = (level: string): string => {
    const labels: Record<string, string> = {
      critical: 'CRITICAL',
      warning: 'WARNING',
      info: 'INFO',
    };
    return labels[level] || level;
  };

  const isExpired = (daysUntilExpiry: number): boolean => {
    return daysUntilExpiry < 0;
  };

  const getDaysText = (daysUntilExpiry: number): string => {
    if (daysUntilExpiry < 0) {
      return `Expired ${Math.abs(daysUntilExpiry)} day${Math.abs(daysUntilExpiry) !== 1 ? 's' : ''} ago`;
    } else if (daysUntilExpiry === 0) {
      return 'Expires today';
    } else if (daysUntilExpiry === 1) {
      return 'Expires tomorrow';
    } else {
      return `Expires in ${daysUntilExpiry} days`;
    }
  };

  const renderItem = ({ item }: { item: ComplianceReminder }) => {
    const expired = isExpired(item.daysUntilExpiry);
    return (
      <TouchableOpacity
        style={styles.item}
        onPress={() => navigation.navigate('ComplianceItemDetail', { itemId: item.item.id })}
      >
        <View style={styles.itemHeader}>
          <View style={styles.itemInfo}>
            <View style={styles.itemTitleRow}>
              <Text style={styles.entityName}>{item.item.entityName}</Text>
              <View style={[
                styles.reminderBadge,
                { backgroundColor: getReminderColor(item.reminderLevel) }
              ]}>
                <Text style={styles.reminderBadgeText}>
                  {getReminderLabel(item.reminderLevel)}
                </Text>
              </View>
            </View>
            <Text style={styles.typeText}>{item.item.type}</Text>
            <Text style={styles.identifierText}>ID: {item.item.identifier}</Text>
          </View>
        </View>
        <View style={styles.itemDetails}>
          <View>
            <Text style={[styles.expiresText, expired && styles.expiredText]}>
              {formatDate(item.item.expiresOn)}
            </Text>
            <Text style={[styles.daysText, expired && styles.expiredText]}>
              {getDaysText(item.daysUntilExpiry)}
            </Text>
          </View>
          {expired && (
            <View style={styles.expiredBadge}>
              <Text style={styles.expiredBadgeText}>EXPIRED</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  const filteredItems = filterType
    ? items.filter(item => item.item.type === filterType)
    : items;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>Compliance Items</Text>
            <Text style={styles.headerSubtitle}>
              {filteredItems.length} item{filteredItems.length !== 1 ? 's' : ''}
            </Text>
          </View>
          <View style={styles.viewModeButtons}>
            <TouchableOpacity
              style={[styles.viewModeButton, viewMode === 'upcoming' && styles.viewModeButtonActive]}
              onPress={() => setViewMode('upcoming')}
            >
              <Text style={[
                styles.viewModeButtonText,
                viewMode === 'upcoming' && styles.viewModeButtonTextActive
              ]}>
                Upcoming
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.viewModeButton, viewMode === 'all' && styles.viewModeButtonActive]}
              onPress={() => setViewMode('all')}
            >
              <Text style={[
                styles.viewModeButtonText,
                viewMode === 'all' && styles.viewModeButtonTextActive
              ]}>
                All
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {summary && (
          <View style={styles.summary}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Critical</Text>
                <Text style={[styles.summaryValue, styles.summaryCritical]}>
                  {summary.critical}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Warning</Text>
                <Text style={[styles.summaryValue, styles.summaryWarning]}>
                  {summary.warning}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Info</Text>
                <Text style={[styles.summaryValue, styles.summaryInfo]}>
                  {summary.info}
                </Text>
              </View>
            </View>
          </View>
        )}

        {types.length > 0 && (
          <View style={styles.filtersContainer}>
            <Text style={styles.filterLabel}>Filter by Type:</Text>
            <View style={styles.filterButtons}>
              <TouchableOpacity
                style={[styles.filterButton, !filterType && styles.filterButtonActive]}
                onPress={() => setFilterType(undefined)}
              >
                <Text style={[styles.filterButtonText, !filterType && styles.filterButtonTextActive]}>
                  All
                </Text>
              </TouchableOpacity>
              {types.map(type => (
                <TouchableOpacity
                  key={type}
                  style={[styles.filterButton, filterType === type && styles.filterButtonActive]}
                  onPress={() => setFilterType(type)}
                >
                  <Text style={[
                    styles.filterButtonText,
                    filterType === type && styles.filterButtonTextActive
                  ]}>
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        <TouchableOpacity
          style={styles.refreshNotificationsButton}
          onPress={refreshNotifications}
          disabled={refreshingNotifications}
        >
          {refreshingNotifications ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.refreshNotificationsText}>
              🔔 Refresh Notifications
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredItems}
        renderItem={renderItem}
        keyExtractor={(item) => item.item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No compliance items found</Text>
            <Text style={styles.emptySubtext}>
              {viewMode === 'upcoming'
                ? 'No upcoming compliance deadlines'
                : 'No compliance items to display'}
            </Text>
          </View>
        }
        contentContainerStyle={filteredItems.length === 0 ? styles.emptyContainer : undefined}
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
    backgroundColor: '#f5f5f5',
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
    alignItems: 'flex-start',
    marginBottom: 16,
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
  viewModeButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  viewModeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#f0f0f0',
  },
  viewModeButtonActive: {
    backgroundColor: '#007AFF',
  },
  viewModeButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  viewModeButtonTextActive: {
    color: '#fff',
  },
  summary: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  summaryCritical: {
    color: '#FF3B30',
  },
  summaryWarning: {
    color: '#FF9500',
  },
  summaryInfo: {
    color: '#007AFF',
  },
  filtersContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  filterButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  item: {
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  itemHeader: {
    marginBottom: 12,
  },
  itemInfo: {
    flex: 1,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  entityName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  reminderBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  reminderBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  typeText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    textTransform: 'capitalize',
  },
  identifierText: {
    fontSize: 14,
    color: '#999',
  },
  itemDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  expiresText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  expiredText: {
    color: '#FF3B30',
  },
  daysText: {
    fontSize: 14,
    color: '#666',
  },
  expiredBadge: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  expiredBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyContainer: {
    flexGrow: 1,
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
  refreshNotificationsButton: {
    marginTop: 16,
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  refreshNotificationsText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

