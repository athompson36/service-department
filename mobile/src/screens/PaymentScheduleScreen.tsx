/**
 * Payment Schedule Screen
 * View and manage scheduled supplier payments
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
import { paymentService, ScheduledPayment } from '../services/paymentService';
import { supplierInvoiceService } from '../services/supplierInvoiceService';
import { useAuth } from '../context/AuthContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PaymentScheduleScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { isAdmin, isStaff } = useAuth();
  const [payments, setPayments] = useState<ScheduledPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalAmount, setTotalAmount] = useState(0);
  const [showCashFlow, setShowCashFlow] = useState(false);
  const [cashFlow, setCashFlow] = useState<any>(null);
  const [loadingCashFlow, setLoadingCashFlow] = useState(false);
  const [sortBy, setSortBy] = useState<'dueDate' | 'amount' | 'supplier'>('dueDate');
  const [filterOverdue, setFilterOverdue] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    loadScheduledPayments();
  }, []);

  const loadScheduledPayments = useCallback(async () => {
    try {
      setLoading(true);
      const response = await paymentService.getScheduledPayments({
        limit: 100, // Get up to 100 scheduled payments
      });
      setPayments(response.data || []);
      setTotalAmount(response.summary?.totalAmount || 0);
    } catch (error: any) {
      console.error('Error loading scheduled payments:', error);
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load scheduled payments');
      setPayments([]);
      setTotalAmount(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadCashFlow = async () => {
    setLoadingCashFlow(true);
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 30); // Last 30 days
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 90); // Next 90 days

      const data = await paymentService.getCashFlow({
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      });
      setCashFlow(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load cash flow data');
    } finally {
      setLoadingCashFlow(false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadScheduledPayments();
  }, [loadScheduledPayments]);

  const handleUnschedule = (payment: ScheduledPayment) => {
    Alert.alert(
      'Unschedule Payment',
      `Unschedule payment for ${payment.supplier?.name || 'Unknown Supplier'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unschedule',
          onPress: async () => {
            try {
              setActionLoading(payment.id);
              await paymentService.unschedulePayment(payment.id);
              await loadScheduledPayments();
              Alert.alert('Success', 'Payment unscheduled');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to unschedule payment');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  const handleMarkPaid = (payment: ScheduledPayment) => {
    Alert.alert(
      'Mark as Paid',
      `Mark ${payment.invoiceNumber} as paid?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Paid',
          onPress: async () => {
            try {
              setActionLoading(payment.id);
              await supplierInvoiceService.markSupplierInvoicePaid(payment.id);
              await loadScheduledPayments();
              Alert.alert('Success', 'Payment marked as paid');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to mark payment as paid');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  const sortedAndFilteredPayments = () => {
    let filtered = [...payments];
    
    // Filter overdue if enabled
    if (filterOverdue) {
      filtered = filtered.filter(p => isOverdue(p.dueDate));
    }
    
    // Sort
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'dueDate':
          return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        case 'amount':
          return b.amount - a.amount;
        case 'supplier':
          return (a.supplier?.name || '').localeCompare(b.supplier?.name || '');
        default:
          return 0;
      }
    });
    
    return filtered;
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const isOverdue = (dueDate: string): boolean => {
    return new Date(dueDate) < new Date();
  };

  const renderPayment = ({ item }: { item: ScheduledPayment }) => {
    const overdue = isOverdue(item.dueDate);
    return (
      <View style={styles.paymentItem}>
        <View style={styles.paymentHeader}>
          <View style={styles.paymentInfo}>
            <Text style={styles.invoiceNumber}>{item.invoiceNumber}</Text>
            <Text style={styles.supplierName}>{item.supplier?.name || 'Unknown Supplier'}</Text>
            {item.po?.job && (
              <Text style={styles.jobNumber}>
                Job: {item.po.job.jobNumber || 'N/A'} - {item.po.job.customer?.name || 'Unknown Customer'}
              </Text>
            )}
          </View>
          <Text style={[styles.amount, overdue && styles.overdueAmount]}>
            ${(Number(item.amount) || 0).toFixed(2)}
          </Text>
        </View>
        <View style={styles.paymentDetails}>
          <Text style={[styles.dueDate, overdue && styles.overdueText]}>
            Due: {formatDate(item.dueDate)}
          </Text>
          {overdue && (
            <View style={styles.overdueBadge}>
              <Text style={styles.overdueBadgeText}>OVERDUE</Text>
            </View>
          )}
        </View>
        <View style={styles.paymentActions}>
          <TouchableOpacity
            style={styles.viewButton}
            onPress={() => navigation.navigate('SupplierInvoiceDetail', { invoiceId: item.id })}
            disabled={actionLoading === item.id}
          >
            <Text style={styles.viewButtonText}>View Details</Text>
          </TouchableOpacity>
          {(isAdmin || isStaff) && (
            <>
              <TouchableOpacity
                style={styles.markPaidButton}
                onPress={() => handleMarkPaid(item)}
                disabled={actionLoading === item.id}
              >
                {actionLoading === item.id ? (
                  <ActivityIndicator size="small" color="#34C759" />
                ) : (
                  <Text style={styles.markPaidButtonText}>Mark Paid</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.unscheduleButton}
                onPress={() => handleUnschedule(item)}
                disabled={actionLoading === item.id}
              >
                {actionLoading === item.id ? (
                  <ActivityIndicator size="small" color="#FF9500" />
                ) : (
                  <Text style={styles.unscheduleButtonText}>Unschedule</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
        {item.po?.job && (
          <TouchableOpacity
            style={styles.viewJobButton}
            onPress={() => navigation.navigate('JobDetail', { jobId: item.po!.job!.id })}
          >
            <Text style={styles.viewJobButtonText}>
              View Job: {item.po.job.jobNumber || 'N/A'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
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
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>Payment Schedule</Text>
            <Text style={styles.headerSubtitle}>
              {sortedAndFilteredPayments().length} payment{sortedAndFilteredPayments().length !== 1 ? 's' : ''} scheduled
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.scheduleButton}
              onPress={() => navigation.navigate('SchedulePayment')}
            >
              <Text style={styles.scheduleButtonText}>Schedule</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cashFlowButton}
              onPress={() => {
                setShowCashFlow(!showCashFlow);
                if (!showCashFlow && !cashFlow) {
                  loadCashFlow();
                }
              }}
            >
              <Text style={styles.cashFlowButtonText}>
                {showCashFlow ? 'Hide' : 'Show'} Cash Flow
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>Total Scheduled:</Text>
          <Text style={styles.summaryAmount}>${(Number(totalAmount) || 0).toFixed(2)}</Text>
        </View>
        
        {/* Filters and Sort */}
        <View style={styles.filtersContainer}>
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Sort by:</Text>
            <View style={styles.filterButtons}>
              <TouchableOpacity
                style={[styles.filterButton, sortBy === 'dueDate' && styles.filterButtonActive]}
                onPress={() => setSortBy('dueDate')}
              >
                <Text style={[styles.filterButtonText, sortBy === 'dueDate' && styles.filterButtonTextActive]}>
                  Due Date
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
              <TouchableOpacity
                style={[styles.filterButton, sortBy === 'supplier' && styles.filterButtonActive]}
                onPress={() => setSortBy('supplier')}
              >
                <Text style={[styles.filterButtonText, sortBy === 'supplier' && styles.filterButtonTextActive]}>
                  Supplier
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[styles.toggleFilter, filterOverdue && styles.toggleFilterActive]}
              onPress={() => setFilterOverdue(!filterOverdue)}
            >
              <Text style={[styles.toggleFilterText, filterOverdue && styles.toggleFilterTextActive]}>
                {filterOverdue ? '✓ ' : ''}Show Overdue Only
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {showCashFlow && (
        <View style={styles.cashFlowSection}>
          <Text style={styles.cashFlowTitle}>Cash Flow Overview</Text>
          {loadingCashFlow ? (
            <ActivityIndicator size="small" color="#007AFF" style={styles.cashFlowLoading} />
          ) : cashFlow ? (
            <View style={styles.cashFlowData}>
              <View style={styles.cashFlowRow}>
                <Text style={styles.cashFlowLabel}>Incoming:</Text>
                <Text style={styles.cashFlowPositive}>${(Number(cashFlow.incoming?.total) || 0).toFixed(2)}</Text>
              </View>
              <View style={styles.cashFlowRow}>
                <Text style={styles.cashFlowLabel}>Outgoing:</Text>
                <Text style={styles.cashFlowNegative}>${(Number(cashFlow.outgoing?.total) || 0).toFixed(2)}</Text>
              </View>
              <View style={[styles.cashFlowRow, styles.cashFlowNet]}>
                <Text style={styles.cashFlowLabel}>Net:</Text>
                <Text style={[
                  styles.cashFlowNetAmount,
                  (Number(cashFlow.net) || 0) >= 0 ? styles.cashFlowPositive : styles.cashFlowNegative
                ]}>
                  ${(Number(cashFlow.net) || 0).toFixed(2)}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.cashFlowError}>Unable to load cash flow data</Text>
          )}
        </View>
      )}

      <FlatList
        data={sortedAndFilteredPayments()}
        renderItem={renderPayment}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {filterOverdue ? 'No overdue payments' : 'No scheduled payments'}
            </Text>
            <Text style={styles.emptySubtext}>
              {filterOverdue 
                ? 'All scheduled payments are up to date'
                : 'Schedule payments from supplier invoice details'}
            </Text>
          </View>
        }
        contentContainerStyle={sortedAndFilteredPayments().length === 0 ? styles.emptyContainer : undefined}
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
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  scheduleButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#34C759',
  },
  scheduleButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cashFlowButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#007AFF',
  },
  cashFlowButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  summaryLabel: {
    fontSize: 16,
    color: '#666',
  },
  summaryAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  cashFlowSection: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  cashFlowTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  cashFlowLoading: {
    marginVertical: 20,
  },
  cashFlowData: {
    gap: 12,
  },
  cashFlowRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cashFlowNet: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  cashFlowLabel: {
    fontSize: 16,
    color: '#666',
  },
  cashFlowPositive: {
    fontSize: 16,
    fontWeight: '600',
    color: '#34C759',
  },
  cashFlowNegative: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF3B30',
  },
  cashFlowNetAmount: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  cashFlowError: {
    fontSize: 14,
    color: '#FF3B30',
    fontStyle: 'italic',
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
  jobNumber: {
    fontSize: 14,
    color: '#999',
  },
  amount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  overdueAmount: {
    color: '#FF3B30',
  },
  paymentDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginBottom: 12,
  },
  dueDate: {
    fontSize: 14,
    color: '#666',
  },
  overdueText: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  overdueBadge: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  overdueBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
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
  toggleFilter: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    alignSelf: 'flex-start',
  },
  toggleFilterActive: {
    backgroundColor: '#E8F5E9',
  },
  toggleFilterText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  toggleFilterTextActive: {
    color: '#2E7D32',
    fontWeight: '600',
  },
  paymentActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  viewButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  viewButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
  },
  unscheduleButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF9500',
    alignItems: 'center',
  },
  unscheduleButtonText: {
    color: '#FF9500',
    fontSize: 14,
    fontWeight: '600',
  },
  markPaidButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#34C759',
    alignItems: 'center',
    minWidth: 100,
  },
  markPaidButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  viewJobButton: {
    marginTop: 8,
    padding: 8,
    borderRadius: 6,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  viewJobButtonText: {
    color: '#007AFF',
    fontSize: 12,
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

