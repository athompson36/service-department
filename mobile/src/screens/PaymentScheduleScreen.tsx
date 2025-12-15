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

  useEffect(() => {
    loadScheduledPayments();
  }, []);

  const loadScheduledPayments = useCallback(async () => {
    try {
      const response = await paymentService.getScheduledPayments({
        limit: 100, // Get up to 100 scheduled payments
      });
      setPayments(response.data);
      setTotalAmount(response.summary.totalAmount);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load scheduled payments');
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
              await paymentService.unschedulePayment(payment.id);
              await loadScheduledPayments();
              Alert.alert('Success', 'Payment unscheduled');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to unschedule payment');
            }
          },
        },
      ]
    );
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
            ${item.amount.toFixed(2)}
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
          >
            <Text style={styles.viewButtonText}>View Details</Text>
          </TouchableOpacity>
          {(isAdmin || isStaff) && (
            <TouchableOpacity
              style={styles.unscheduleButton}
              onPress={() => handleUnschedule(item)}
            >
              <Text style={styles.unscheduleButtonText}>Unschedule</Text>
            </TouchableOpacity>
          )}
        </View>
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
              {payments.length} payment{payments.length !== 1 ? 's' : ''} scheduled
            </Text>
          </View>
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
        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>Total Scheduled:</Text>
          <Text style={styles.summaryAmount}>${totalAmount.toFixed(2)}</Text>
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
                <Text style={styles.cashFlowPositive}>${cashFlow.incoming?.total?.toFixed(2) || '0.00'}</Text>
              </View>
              <View style={styles.cashFlowRow}>
                <Text style={styles.cashFlowLabel}>Outgoing:</Text>
                <Text style={styles.cashFlowNegative}>${cashFlow.outgoing?.total?.toFixed(2) || '0.00'}</Text>
              </View>
              <View style={[styles.cashFlowRow, styles.cashFlowNet]}>
                <Text style={styles.cashFlowLabel}>Net:</Text>
                <Text style={[
                  styles.cashFlowNetAmount,
                  (cashFlow.net || 0) >= 0 ? styles.cashFlowPositive : styles.cashFlowNegative
                ]}>
                  ${(cashFlow.net || 0).toFixed(2)}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.cashFlowError}>Unable to load cash flow data</Text>
          )}
        </View>
      )}

      <FlatList
        data={payments}
        renderItem={renderPayment}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No scheduled payments</Text>
            <Text style={styles.emptySubtext}>
              Schedule payments from supplier invoice details
            </Text>
          </View>
        }
        contentContainerStyle={payments.length === 0 ? styles.emptyContainer : undefined}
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
  paymentActions: {
    flexDirection: 'row',
    gap: 12,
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

