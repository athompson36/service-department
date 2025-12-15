/**
 * Billing Profiles Screen
 * Lists all billing profiles for a customer or all customers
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
  TextInput,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { billingProfileService, BillingProfile } from '../services/billingProfileService';
import { customerService } from '../services/customerService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function BillingProfilesScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { customerId } = (route.params as { customerId?: string }) || {};

  const [billingProfiles, setBillingProfiles] = useState<BillingProfile[]>([]);
  const [filteredProfiles, setFilteredProfiles] = useState<BillingProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [customerName, setCustomerName] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'customer' | 'date'>('default');

  useEffect(() => {
    loadBillingProfiles();
    if (customerId) {
      loadCustomerName();
    }
  }, [customerId]);

  const loadBillingProfiles = useCallback(async () => {
    try {
      const data = customerId
        ? await billingProfileService.getCustomerBillingProfiles(customerId)
        : await billingProfileService.getBillingProfiles();
      setBillingProfiles(data);
      applyFiltersAndSort(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load billing profiles');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [customerId]);

  const applyFiltersAndSort = useCallback((profiles: BillingProfile[]) => {
    let filtered = [...profiles];

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(profile => 
        profile.billingName.toLowerCase().includes(query) ||
        profile.label?.toLowerCase().includes(query) ||
        profile.billingEmail?.toLowerCase().includes(query) ||
        profile.billingPhone?.includes(query) ||
        profile.billingAddressLine1.toLowerCase().includes(query) ||
        profile.city.toLowerCase().includes(query) ||
        profile.state.toLowerCase().includes(query) ||
        profile.customer?.name.toLowerCase().includes(query)
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      if (sortBy === 'default') {
        // Default: isDefault first, then by creation date
        if (a.isDefault !== b.isDefault) {
          return a.isDefault ? -1 : 1;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      } else if (sortBy === 'name') {
        return a.billingName.localeCompare(b.billingName);
      } else if (sortBy === 'customer') {
        const aName = a.customer?.name || '';
        const bName = b.customer?.name || '';
        return aName.localeCompare(bName);
      } else if (sortBy === 'date') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return 0;
    });

    setFilteredProfiles(filtered);
  }, [searchQuery, sortBy]);

  useEffect(() => {
    applyFiltersAndSort(billingProfiles);
  }, [searchQuery, sortBy, billingProfiles, applyFiltersAndSort]);

  const loadCustomerName = async () => {
    if (!customerId) return;
    try {
      const customer = await customerService.getCustomer(customerId);
      setCustomerName(customer.name);
    } catch (error) {
      // Ignore error, just don't show customer name
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadBillingProfiles();
  }, [loadBillingProfiles]);

  const handleDelete = (profile: BillingProfile) => {
    Alert.alert(
      'Delete Billing Profile',
      `Are you sure you want to delete "${profile.label || profile.billingName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await billingProfileService.deleteBillingProfile(profile.id);
              await loadBillingProfiles();
              Alert.alert('Success', 'Billing profile deleted');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to delete billing profile');
            }
          },
        },
      ]
    );
  };

  const renderBillingProfile = ({ item }: { item: BillingProfile }) => (
    <TouchableOpacity
      style={styles.profileItem}
      onPress={() => navigation.navigate('BillingProfileDetail', { profileId: item.id, customerId: item.customerId })}
    >
      <View style={styles.profileHeader}>
        <View style={styles.profileInfo}>
          {item.label && (
            <Text style={styles.profileLabel}>{item.label}</Text>
          )}
          <Text style={styles.profileName}>{item.billingName}</Text>
          {!customerId && item.customer && (
            <Text style={styles.customerName}>{item.customer.name}</Text>
          )}
        </View>
        {item.isDefault && (
          <View style={styles.defaultBadge}>
            <Text style={styles.defaultBadgeText}>Default</Text>
          </View>
        )}
      </View>
      <View style={styles.profileDetails}>
        <Text style={styles.addressText} numberOfLines={2}>
          {item.billingAddressLine1}
          {item.billingAddressLine2 && `, ${item.billingAddressLine2}`}
        </Text>
        <Text style={styles.addressText}>
          {item.city}, {item.state} {item.postalCode}
        </Text>
        {item.billingEmail && (
          <Text style={styles.emailText}>{item.billingEmail}</Text>
        )}
        {item.billingPhone && (
          <Text style={styles.phoneText}>{item.billingPhone}</Text>
        )}
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {customerId && customerName && (
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Billing Profiles</Text>
          <Text style={styles.headerSubtitle}>{customerName}</Text>
        </View>
      )}

      {!customerId && (
        <View style={styles.filtersContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search billing profiles..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#999"
          />
          <View style={styles.sortButtons}>
            <Text style={styles.sortLabel}>Sort:</Text>
            <TouchableOpacity
              style={[styles.sortButton, sortBy === 'default' && styles.sortButtonActive]}
              onPress={() => setSortBy('default')}
            >
              <Text style={[styles.sortButtonText, sortBy === 'default' && styles.sortButtonTextActive]}>
                Default
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sortButton, sortBy === 'name' && styles.sortButtonActive]}
              onPress={() => setSortBy('name')}
            >
              <Text style={[styles.sortButtonText, sortBy === 'name' && styles.sortButtonTextActive]}>
                Name
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sortButton, sortBy === 'customer' && styles.sortButtonActive]}
              onPress={() => setSortBy('customer')}
            >
              <Text style={[styles.sortButtonText, sortBy === 'customer' && styles.sortButtonTextActive]}>
                Customer
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sortButton, sortBy === 'date' && styles.sortButtonActive]}
              onPress={() => setSortBy('date')}
            >
              <Text style={[styles.sortButtonText, sortBy === 'date' && styles.sortButtonTextActive]}>
                Date
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <FlatList
        data={filteredProfiles}
        renderItem={renderBillingProfile}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {searchQuery ? 'No billing profiles match your search' : 'No billing profiles found'}
            </Text>
            {customerId && (
              <TouchableOpacity
                style={styles.createButton}
                onPress={() => navigation.navigate('CreateBillingProfile', { customerId })}
              >
                <Text style={styles.createButtonText}>Create Billing Profile</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        contentContainerStyle={filteredProfiles.length === 0 ? styles.emptyContainer : undefined}
        ListHeaderComponent={
          filteredProfiles.length > 0 && billingProfiles.length !== filteredProfiles.length ? (
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsText}>
                Showing {filteredProfiles.length} of {billingProfiles.length} profiles
              </Text>
            </View>
          ) : null
        }
      />

      {customerId && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('CreateBillingProfile', { customerId })}
        >
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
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
    backgroundColor: '#f5f5f5',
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
    fontSize: 16,
    color: '#666',
  },
  profileItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  profileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  profileInfo: {
    flex: 1,
  },
  profileLabel: {
    fontSize: 12,
    color: '#666',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  customerName: {
    fontSize: 14,
    color: '#999',
  },
  defaultBadge: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  defaultBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  profileDetails: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  addressText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  emailText: {
    fontSize: 14,
    color: '#007AFF',
    marginTop: 4,
  },
  phoneText: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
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
    fontSize: 16,
    color: '#999',
    marginBottom: 20,
  },
  createButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  fabText: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '300',
  },
  filtersContainer: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  searchInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  sortButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  sortLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginRight: 8,
  },
  sortButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
  },
  sortButtonActive: {
    backgroundColor: '#007AFF',
  },
  sortButtonText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  sortButtonTextActive: {
    color: '#fff',
  },
  resultsHeader: {
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  resultsText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});

