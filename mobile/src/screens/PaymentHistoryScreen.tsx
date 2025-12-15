/**
 * Payment History Screen
 * View past payments for customer and supplier invoices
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
import { invoiceService, Invoice } from '../services/invoiceService';
import { supplierInvoiceService, SupplierInvoice } from '../services/supplierInvoiceService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface PaymentHistoryItem {
  id: string;
  type: 'customer' | 'supplier';
  invoiceNumber: string;
  amount: number;
  paidAt: string;
  customerName?: string;
  supplierName?: string;
  jobNumber?: string;
  invoiceId: string;
}

export default function PaymentHistoryScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [allPayments, setAllPayments] = useState<PaymentHistoryItem[]>([]);
  const [payments, setPayments] = useState<PaymentHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'customer' | 'supplier'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');

  useEffect(() => {
    loadPaymentHistory();
  }, []);

  useEffect(() => {
    // Re-sort/filter when filter or sort changes
    sortAndFilterPayments();
  }, [filterType, sortBy, allPayments]);

  const loadPaymentHistory = useCallback(async () => {
    try {
      setLoading(true);
      
      // Load paid customer invoices
      const customerInvoices = await invoiceService.getInvoices({
        status: 'paid',
        limit: 100,
      });

      // Load paid supplier invoices
      const supplierInvoices = await supplierInvoiceService.getSupplierInvoices({
        status: 'paid',
        limit: 100,
      });

      // Combine and format
      const paymentItems: PaymentHistoryItem[] = [
        ...customerInvoices.map((inv: Invoice) => ({
          id: `customer-${inv.id}`,
          type: 'customer' as const,
          invoiceNumber: inv.invoiceNumber,
          amount: parseFloat(inv.total.toString()),
          paidAt: inv.paidAt || inv.updatedAt,
          customerName: inv.job?.customer?.name,
          jobNumber: inv.job?.jobNumber,
          invoiceId: inv.id,
        })),
        ...supplierInvoices.map((inv: SupplierInvoice) => ({
          id: `supplier-${inv.id}`,
          type: 'supplier' as const,
          invoiceNumber: inv.invoiceNumber,
          amount: inv.amount,
          paidAt: inv.updatedAt, // Supplier invoices don't have paidAt, use updatedAt
          supplierName: inv.supplier?.name,
          jobNumber: inv.po?.job?.jobNumber,
          invoiceId: inv.id,
        })),
      ];

      setAllPayments(paymentItems);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load payment history');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const sortAndFilterPayments = () => {
    // Filter by type
    let filtered = [...allPayments];
    if (filterType !== 'all') {
      filtered = filtered.filter(p => p.type === filterType);
    }

    // Sort
    filtered.sort((a, b) => {
      if (sortBy === 'date') {
        return new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime(); // Most recent first
      } else {
        return b.amount - a.amount; // Highest amount first
      }
    });

    setPayments(filtered);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadPaymentHistory();
  }, [loadPaymentHistory]);

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatDateTime = (dateString: string): string => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const getTotalAmount = (): number => {
    return payments.reduce((sum, p) => sum + p.amount, 0);
  };

  const getCustomerTotal = (): number => {
    return payments.filter(p => p.type === 'customer').reduce((sum, p) => sum + p.amount, 0);
  };

  const getSupplierTotal = (): number => {
    return payments.filter(p => p.type === 'supplier').reduce((sum, p) => sum + p.amount, 0);
  };

  const renderPayment = ({ item }: { item: PaymentHistoryItem }) => {
    return (
      <TouchableOpacity
        style={styles.paymentItem}
        onPress={() => {
          if (item.type === 'customer') {
            navigation.navigate('InvoiceDetail', { invoiceId: item.invoiceId });
          } else {
            navigation.navigate('SupplierInvoiceDetail', { invoiceId: item.invoiceId });
          }
        }}
      >
        <View style={styles.paymentHeader}>
          <View style={styles.paymentInfo}>
            <View style={styles.paymentTypeRow}>
              <View style={[
                styles.typeBadge,
                item.type === 'customer' ? styles.typeBadgeCustomer : styles.typeBadgeSupplier
              ]}>
                <Text style={styles.typeBadgeText}>
                  {item.type === 'customer' ? '💰 Customer' : '🧾 Supplier'}
                </Text>
              </View>
              <Text style={styles.invoiceNumber}>{item.invoiceNumber}</Text>
            </View>
            {item.type === 'customer' && item.customerName && (
              <Text style={styles.nameText}>{item.customerName}</Text>
            )}
            {item.type === 'supplier' && item.supplierName && (
              <Text style={styles.nameText}>{item.supplierName}</Text>
            )}
            {item.jobNumber && (
              <Text style={styles.jobNumber}>Job: {item.jobNumber}</Text>
            )}
          </View>
          <Text style={styles.amount}>${item.amount.toFixed(2)}</Text>
        </View>
        <View style={styles.paymentFooter}>
          <Text style={styles.dateText}>{formatDateTime(item.paidAt)}</Text>
          <Text style={styles.viewLink}>View Details →</Text>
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

  const filteredPayments = payments.filter(p => {
    if (filterType === 'all') return true;
    return p.type === filterType;
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>Payment History</Text>
            <Text style={styles.headerSubtitle}>
              {filteredPayments.length} payment{filteredPayments.length !== 1 ? 's' : ''} recorded
            </Text>
          </View>
        </View>
        
        {/* Summary */}
        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total:</Text>
            <Text style={styles.summaryAmount}>${getTotalAmount().toFixed(2)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Customer Payments:</Text>
            <Text style={[styles.summaryAmount, styles.summaryAmountPositive]}>
              ${getCustomerTotal().toFixed(2)}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Supplier Payments:</Text>
            <Text style={[styles.summaryAmount, styles.summaryAmountNegative]}>
              -${getSupplierTotal().toFixed(2)}
            </Text>
          </View>
          <View style={[styles.summaryRow, styles.summaryNet]}>
            <Text style={styles.summaryLabel}>Net:</Text>
            <Text style={[
              styles.summaryAmount,
              (getCustomerTotal() - getSupplierTotal()) >= 0 
                ? styles.summaryAmountPositive 
                : styles.summaryAmountNegative
            ]}>
              ${(getCustomerTotal() - getSupplierTotal()).toFixed(2)}
            </Text>
          </View>
        </View>

        {/* Filters */}
        <View style={styles.filtersContainer}>
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Type:</Text>
            <View style={styles.filterButtons}>
              <TouchableOpacity
                style={[styles.filterButton, filterType === 'all' && styles.filterButtonActive]}
                onPress={() => setFilterType('all')}
              >
                <Text style={[styles.filterButtonText, filterType === 'all' && styles.filterButtonTextActive]}>
                  All
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterButton, filterType === 'customer' && styles.filterButtonActive]}
                onPress={() => setFilterType('customer')}
              >
                <Text style={[styles.filterButtonText, filterType === 'customer' && styles.filterButtonTextActive]}>
                  Customer
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterButton, filterType === 'supplier' && styles.filterButtonActive]}
                onPress={() => setFilterType('supplier')}
              >
                <Text style={[styles.filterButtonText, filterType === 'supplier' && styles.filterButtonTextActive]}>
                  Supplier
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Sort by:</Text>
            <View style={styles.filterButtons}>
              <TouchableOpacity
                style={[styles.filterButton, sortBy === 'date' && styles.filterButtonActive]}
                onPress={() => setSortBy('date')}
              >
                <Text style={[styles.filterButtonText, sortBy === 'date' && styles.filterButtonTextActive]}>
                  Date
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterButton, sortBy === 'amount' && styles.filterButtonActive]}
                onPress={() => setSortBy('amount')}
              >
                <Text style={[styles.filterButtonText, sortBy === 'amount' && styles.filterButtonTextActive]}>
                  Amount
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      <FlatList
        data={filteredPayments}
        renderItem={renderPayment}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No payment history</Text>
            <Text style={styles.emptySubtext}>
              {filterType === 'all' 
                ? 'No payments have been recorded yet'
                : `No ${filterType} payments found`}
            </Text>
          </View>
        }
        contentContainerStyle={filteredPayments.length === 0 ? styles.emptyContainer : undefined}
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
  summary: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryNet: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
  },
  summaryAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  summaryAmountPositive: {
    color: '#34C759',
  },
  summaryAmountNegative: {
    color: '#FF3B30',
  },
  filtersContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  filterRow: {
    marginBottom: 12,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  filterButtons: {
    flexDirection: 'row',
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
  paymentItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  paymentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeBadgeCustomer: {
    backgroundColor: '#E8F5E9',
  },
  typeBadgeSupplier: {
    backgroundColor: '#FFF3E0',
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  invoiceNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  nameText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  jobNumber: {
    fontSize: 14,
    color: '#999',
  },
  amount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  paymentFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  dateText: {
    fontSize: 14,
    color: '#666',
  },
  viewLink: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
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
});

