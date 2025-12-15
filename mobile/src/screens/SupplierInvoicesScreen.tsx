/**
 * Supplier Invoices Screen
 * Lists all supplier invoices with filtering and status management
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
import { supplierInvoiceService, SupplierInvoice } from '../services/supplierInvoiceService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SupplierInvoicesScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'status'>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [showOverdueOnly, setShowOverdueOnly] = useState(false);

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

  // Filter and sort invoices
  const filteredAndSortedInvoices = useMemo(() => {
    let filtered = [...invoices];

    // Apply search filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(inv => 
        inv.invoiceNumber.toLowerCase().includes(searchLower) ||
        inv.supplier?.name?.toLowerCase().includes(searchLower) ||
        inv.po?.poNumber?.toLowerCase().includes(searchLower) ||
        inv.po?.job?.jobNumber?.toLowerCase().includes(searchLower)
      );
    }

    // Apply overdue filter
    if (showOverdueOnly) {
      filtered = filtered.filter(inv => isOverdue(inv.dueDate, inv.status));
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let comparison = 0;
      
      if (sortBy === 'date') {
        comparison = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      } else if (sortBy === 'amount') {
        comparison = a.amount - b.amount;
      } else if (sortBy === 'status') {
        comparison = a.status.localeCompare(b.status);
      }
      
      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [invoices, searchTerm, showOverdueOnly, sortBy, sortDirection]);

  // Calculate summary statistics
  const summary = useMemo(() => {
    const total = invoices.length;
    const byStatus = invoices.reduce((acc, inv) => {
      acc[inv.status] = (acc[inv.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const totalAmount = invoices.reduce((sum, inv) => sum + inv.amount, 0);
    const unpaidAmount = invoices
      .filter(inv => inv.status === 'unpaid' || inv.status === 'scheduled')
      .reduce((sum, inv) => sum + inv.amount, 0);
    const overdueCount = invoices.filter(inv => isOverdue(inv.dueDate, inv.status)).length;
    
    return { total, byStatus, totalAmount, unpaidAmount, overdueCount };
  }, [invoices]);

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
      {/* Summary Statistics */}
      <View style={styles.summaryContainer}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Total</Text>
          <Text style={styles.summaryValue}>{summary.total}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Total Amount</Text>
          <Text style={styles.summaryValue}>${summary.totalAmount.toFixed(2)}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Unpaid</Text>
          <Text style={[styles.summaryValue, styles.summaryUnpaid]}>
            ${summary.unpaidAmount.toFixed(2)}
          </Text>
        </View>
        {summary.overdueCount > 0 && (
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Overdue</Text>
            <Text style={[styles.summaryValue, styles.summaryOverdue]}>
              {summary.overdueCount}
            </Text>
          </View>
        )}
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by invoice #, supplier, PO..."
          value={searchTerm}
          onChangeText={setSearchTerm}
          placeholderTextColor="#999"
        />
      </View>

      {/* Sort Controls */}
      <View style={styles.sortContainer}>
        <Text style={styles.sortLabel}>Sort by:</Text>
        <TouchableOpacity
          style={[styles.sortButton, sortBy === 'date' && styles.sortButtonActive]}
          onPress={() => {
            if (sortBy === 'date') {
              setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
            } else {
              setSortBy('date');
              setSortDirection('asc');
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

      {/* Filter Buttons */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterButton, !selectedStatus && !showOverdueOnly && styles.filterButtonActive]}
          onPress={() => {
            setSelectedStatus(undefined);
            setShowOverdueOnly(false);
          }}
        >
          <Text style={[styles.filterButtonText, !selectedStatus && !showOverdueOnly && styles.filterButtonTextActive]}>
            All
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, showOverdueOnly && styles.filterButtonActive]}
          onPress={() => {
            setShowOverdueOnly(!showOverdueOnly);
            setSelectedStatus(undefined);
          }}
        >
          <Text style={[styles.filterButtonText, showOverdueOnly && styles.filterButtonTextActive]}>
            Overdue
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedStatus === 'unpaid' && styles.filterButtonActive]}
          onPress={() => {
            setSelectedStatus('unpaid');
            setShowOverdueOnly(false);
          }}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'unpaid' && styles.filterButtonTextActive]}>
            Unpaid
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedStatus === 'scheduled' && styles.filterButtonActive]}
          onPress={() => {
            setSelectedStatus('scheduled');
            setShowOverdueOnly(false);
          }}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'scheduled' && styles.filterButtonTextActive]}>
            Scheduled
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedStatus === 'paid' && styles.filterButtonActive]}
          onPress={() => {
            setSelectedStatus('paid');
            setShowOverdueOnly(false);
          }}
        >
          <Text style={[styles.filterButtonText, selectedStatus === 'paid' && styles.filterButtonTextActive]}>
            Paid
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredAndSortedInvoices}
        renderItem={renderInvoice}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {searchTerm || showOverdueOnly || selectedStatus
                ? 'No supplier invoices match your filters'
                : 'No supplier invoices found'}
            </Text>
            {!searchTerm && !showOverdueOnly && !selectedStatus && (
              <TouchableOpacity
                style={styles.createButton}
                onPress={() => navigation.navigate('CreateSupplierInvoice')}
              >
                <Text style={styles.createButtonText}>Create First Supplier Invoice</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        contentContainerStyle={filteredAndSortedInvoices.length === 0 ? styles.emptyContainer : undefined}
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('CreateSupplierInvoice')}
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
  summaryContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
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
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  summaryUnpaid: {
    color: '#FF9500',
  },
  summaryOverdue: {
    color: '#FF3B30',
  },
  searchContainer: {
    backgroundColor: '#fff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  searchInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    color: '#333',
  },
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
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
    marginBottom: 16,
  },
  createButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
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
});

