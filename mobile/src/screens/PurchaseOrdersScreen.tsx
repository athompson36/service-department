/**
 * Purchase Orders Screen
 * Lists all purchase orders with filtering and status management
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'status'>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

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

  // Filter and sort purchase orders
  const filteredAndSortedPOs = useMemo(() => {
    let filtered = [...purchaseOrders];

    // Apply search filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(po => 
        po.poNumber.toLowerCase().includes(searchLower) ||
        po.supplier?.name?.toLowerCase().includes(searchLower) ||
        po.job?.jobNumber?.toLowerCase().includes(searchLower) ||
        po.job?.customer?.name?.toLowerCase().includes(searchLower)
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let comparison = 0;
      
      if (sortBy === 'date') {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === 'amount') {
        const amountA = a.totalCost ? parseFloat(a.totalCost.toString()) : 0;
        const amountB = b.totalCost ? parseFloat(b.totalCost.toString()) : 0;
        comparison = amountA - amountB;
      } else if (sortBy === 'status') {
        comparison = a.status.localeCompare(b.status);
      }
      
      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [purchaseOrders, searchTerm, sortBy, sortDirection]);

  // Calculate summary statistics
  const summary = useMemo(() => {
    const total = purchaseOrders.length;
    const byStatus = purchaseOrders.reduce((acc, po) => {
      acc[po.status] = (acc[po.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const totalValue = purchaseOrders.reduce((sum, po) => {
      return sum + (po.totalCost ? parseFloat(po.totalCost.toString()) : 0);
    }, 0);
    
    return { total, byStatus, totalValue };
  }, [purchaseOrders]);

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
          <Text style={styles.totalCost}>${(item.totalCost || 0).toFixed(2)}</Text>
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
      {/* Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total POs:</Text>
          <Text style={styles.summaryValue}>{summary.total}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total Value:</Text>
          <Text style={styles.summaryValue}>${summary.totalValue.toFixed(2)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Draft:</Text>
          <Text style={styles.summaryValue}>{summary.byStatus.draft || 0}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Issued:</Text>
          <Text style={styles.summaryValue}>{summary.byStatus.issued || 0}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Received:</Text>
          <Text style={styles.summaryValue}>{summary.byStatus.received || 0}</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by PO number, supplier, or job..."
          value={searchTerm}
          onChangeText={setSearchTerm}
          placeholderTextColor="#999"
        />
      </View>

      {/* Filter and Sort Controls */}
      <View style={styles.controlsContainer}>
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

        <View style={styles.sortContainer}>
          <Text style={styles.sortLabel}>Sort:</Text>
          <TouchableOpacity
            style={[styles.sortButton, sortBy === 'date' && styles.sortButtonActive]}
            onPress={() => {
              if (sortBy === 'date') {
                setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
              } else {
                setSortBy('date');
                setSortDirection('desc');
              }
            }}
          >
            <Text style={[styles.sortButtonText, sortBy === 'date' && styles.sortButtonTextActive]}>
              Date {sortBy === 'date' && (sortDirection === 'asc' ? '↑' : '↓')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortButton, sortBy === 'amount' && styles.sortButtonActive]}
            onPress={() => {
              if (sortBy === 'amount') {
                setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
              } else {
                setSortBy('amount');
                setSortDirection('desc');
              }
            }}
          >
            <Text style={[styles.sortButtonText, sortBy === 'amount' && styles.sortButtonTextActive]}>
              Amount {sortBy === 'amount' && (sortDirection === 'asc' ? '↑' : '↓')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortButton, sortBy === 'status' && styles.sortButtonActive]}
            onPress={() => {
              if (sortBy === 'status') {
                setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
              } else {
                setSortBy('status');
                setSortDirection('asc');
              }
            }}
          >
            <Text style={[styles.sortButtonText, sortBy === 'status' && styles.sortButtonTextActive]}>
              Status {sortBy === 'status' && (sortDirection === 'asc' ? '↑' : '↓')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Results Count */}
      {searchTerm && (
        <View style={styles.resultsContainer}>
          <Text style={styles.resultsText}>
            {filteredAndSortedPOs.length} result{filteredAndSortedPOs.length !== 1 ? 's' : ''} found
          </Text>
        </View>
      )}

      <FlatList
        data={filteredAndSortedPOs}
        renderItem={renderPurchaseOrder}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {searchTerm ? 'No purchase orders match your search' : 'No purchase orders found'}
            </Text>
            {!searchTerm && (
              <TouchableOpacity
                style={styles.createButton}
                onPress={() => navigation.navigate('CreatePurchaseOrder')}
              >
                <Text style={styles.createButtonText}>Create Purchase Order</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        contentContainerStyle={filteredAndSortedPOs.length === 0 ? styles.emptyContainer : styles.listContent}
      />

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('CreatePurchaseOrder')}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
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
  summaryCard: {
    backgroundColor: '#fff',
    padding: 16,
    margin: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  searchContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  searchInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#333',
  },
  controlsContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 8,
  },
  sortLabel: {
    fontSize: 14,
    color: '#666',
    marginRight: 8,
  },
  sortButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    marginRight: 8,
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
  resultsContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f5f5f5',
  },
  resultsText: {
    fontSize: 12,
    color: '#666',
  },
  listContent: {
    paddingBottom: 80,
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
    fontSize: 28,
    color: '#fff',
    fontWeight: '300',
  },
});

