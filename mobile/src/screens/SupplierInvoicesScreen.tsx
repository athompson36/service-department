/**
 * Supplier Invoices Screen
 * Lists all supplier invoices with filtering and status management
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
import { supplierInvoiceService, SupplierInvoice } from '../services/supplierInvoiceService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SupplierInvoicesScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>();

  useEffect(() => {
    loadSupplierInvoices();
  }, [selectedStatus]);

  const loadSupplierInvoices = useCallback(async () => {
    try {
      const data = await supplierInvoiceService.getSupplierInvoices({
        status: selectedStatus,
      });
      setInvoices(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load supplier invoices');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedStatus]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadSupplierInvoices();
  }, [loadSupplierInvoices]);

  const getStatusColor = (status: string): string => {
    const colors: Record<string, string> = {
      unpaid: '#FF9500',
      scheduled: '#007AFF',
      paid: '#34C759',
    };
    return colors[status] || '#8E8E93';
  };

  const getStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      unpaid: 'Unpaid',
      scheduled: 'Scheduled',
      paid: 'Paid',
    };
    return labels[status] || status;
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const isOverdue = (dueDate: string, status: string): boolean => {
    if (status === 'paid') return false;
    return new Date(dueDate) < new Date();
  };

  const renderInvoice = ({ item }: { item: SupplierInvoice }) => {
    const overdue = isOverdue(item.dueDate, item.status);
    return (
      <TouchableOpacity
        style={styles.invoiceItem}
        onPress={() => navigation.navigate('SupplierInvoiceDetail', { invoiceId: item.id })}
      >
        <View style={styles.invoiceHeader}>
          <View>
            <Text style={styles.invoiceNumber}>{item.invoiceNumber}</Text>
            <Text style={styles.supplierName}>{item.supplier?.name || 'Unknown Supplier'}</Text>
            {item.po && (
              <Text style={styles.poNumber}>PO: {item.po.poNumber}</Text>
            )}
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <Text style={styles.statusText}>{getStatusLabel(item.status)}</Text>
          </View>
        </View>
        <View style={styles.invoiceDetails}>
          <Text style={styles.amount}>${item.amount.toFixed(2)}</Text>
          <View>
            <Text style={[styles.dueDate, overdue && styles.overdueText]}>
              Due: {formatDate(item.dueDate)}
            </Text>
            {overdue && (
              <Text style={styles.overdueLabel}>OVERDUE</Text>
            )}
          </View>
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
          style={[styles.filterButton, selectedStatus === 'unpaid' && styles.filterButtonActive]}
          onPress={() => setSelectedStatus('unpaid')}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'unpaid' && styles.filterButtonTextActive]}>
            Unpaid
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedStatus === 'scheduled' && styles.filterButtonActive]}
          onPress={() => setSelectedStatus('scheduled')}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'scheduled' && styles.filterButtonTextActive]}>
            Scheduled
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedStatus === 'paid' && styles.filterButtonActive]}
          onPress={() => setSelectedStatus('paid')}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'paid' && styles.filterButtonTextActive]}>
            Paid
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={invoices}
        renderItem={renderInvoice}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No supplier invoices found</Text>
          </View>
        }
        contentContainerStyle={invoices.length === 0 ? styles.emptyContainer : undefined}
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
  invoiceItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  invoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  invoiceNumber: {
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
  poNumber: {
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
  invoiceDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  amount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  dueDate: {
    fontSize: 14,
    color: '#666',
    textAlign: 'right',
  },
  overdueText: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  overdueLabel: {
    fontSize: 12,
    color: '#FF3B30',
    fontWeight: '600',
    textAlign: 'right',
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
  },
});

