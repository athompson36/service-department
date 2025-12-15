/**
 * Purchase Orders Screen
 * Lists all purchase orders with filtering and status management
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
import { purchaseOrdersService } from '../services/purchaseOrdersService';
import { PurchaseOrder } from '../types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PurchaseOrdersScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>();

  useEffect(() => {
    loadPurchaseOrders();
  }, [selectedStatus]);

  const loadPurchaseOrders = useCallback(async () => {
    try {
      const data = await purchaseOrdersService.getPurchaseOrders({
        status: selectedStatus,
      });
      setPurchaseOrders(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load purchase orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedStatus]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadPurchaseOrders();
  }, [loadPurchaseOrders]);

  const getStatusColor = (status: string): string => {
    const colors: Record<string, string> = {
      draft: '#8E8E93',
      issued: '#007AFF',
      received: '#34C759',
      cancelled: '#FF3B30',
    };
    return colors[status] || '#8E8E93';
  };

  const getStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      draft: 'Draft',
      issued: 'Issued',
      received: 'Received',
      cancelled: 'Cancelled',
    };
    return labels[status] || status;
  };

  const renderPurchaseOrder = ({ item }: { item: PurchaseOrder }) => (
    <TouchableOpacity
      style={styles.poItem}
      onPress={() => navigation.navigate('PurchaseOrderDetail', { poId: item.id })}
    >
      <View style={styles.poHeader}>
        <View>
          <Text style={styles.poNumber}>{item.poNumber}</Text>
          <Text style={styles.supplierName}>{item.supplier?.name || 'Unknown Supplier'}</Text>
          {item.job && (
            <Text style={styles.jobNumber}>Job: {item.job.jobNumber || 'N/A'}</Text>
          )}
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.statusText}>{getStatusLabel(item.status)}</Text>
        </View>
      </View>
      <View style={styles.poDetails}>
        {item.totalCost && (
          <Text style={styles.totalCost}>${item.totalCost.toFixed(2)}</Text>
        )}
        <Text style={styles.date}>
          Created: {new Date(item.createdAt).toLocaleDateString()}
        </Text>
        {item.expectedAt && (
          <Text style={styles.date}>
            Expected: {new Date(item.expectedAt).toLocaleDateString()}
          </Text>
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
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterButton, !selectedStatus && styles.filterButtonActive]}
          onPress={() => setSelectedStatus(undefined)}
        >
          <Text style={[styles.filterButtonText, !selectedStatus && styles.filterButtonTextActive]}>
            All
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedStatus === 'draft' && styles.filterButtonActive]}
          onPress={() => setSelectedStatus('draft')}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'draft' && styles.filterButtonTextActive]}>
            Draft
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedStatus === 'issued' && styles.filterButtonActive]}
          onPress={() => setSelectedStatus('issued')}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'issued' && styles.filterButtonTextActive]}>
            Issued
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedStatus === 'received' && styles.filterButtonActive]}
          onPress={() => setSelectedStatus('received')}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'received' && styles.filterButtonTextActive]}>
            Received
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={purchaseOrders}
        renderItem={renderPurchaseOrder}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No purchase orders found</Text>
            <TouchableOpacity
              style={styles.createButton}
              onPress={() => navigation.navigate('CreatePurchaseOrder')}
            >
              <Text style={styles.createButtonText}>Create Purchase Order</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={purchaseOrders.length === 0 ? styles.emptyContainer : undefined}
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
  filterContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  poItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  poHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  poNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  supplierName: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  jobNumber: {
    fontSize: 14,
    color: '#999',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  poDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  totalCost: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  date: {
    fontSize: 12,
    color: '#999',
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
});

