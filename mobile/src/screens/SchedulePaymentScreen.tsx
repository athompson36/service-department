/**
 * Schedule Payment Screen
 * Manually schedule supplier payments from unpaid invoices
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
import { paymentService } from '../services/paymentService';
import { invoiceService, Invoice } from '../services/invoiceService';
import { useAuth } from '../context/AuthContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SchedulePaymentScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { isAdmin, isStaff } = useAuth();
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedInvoices, setSelectedInvoices] = useState<Set<string>>(new Set());
  const [scheduling, setScheduling] = useState(false);
  const [customerInvoices, setCustomerInvoices] = useState<Record<string, Invoice>>({});

  useEffect(() => {
    loadUnpaidInvoices();
  }, []);

  const loadUnpaidInvoices = useCallback(async () => {
    try {
      setLoading(true);
      const data = await supplierInvoiceService.getSupplierInvoices({
        status: 'unpaid',
        limit: 100,
      });
      
      // Ensure amounts are numbers (handle Prisma Decimal types)
      const normalizedData = (data || []).map(inv => ({
        ...inv,
        amount: Number(inv.amount) || 0,
      }));
      
      setInvoices(normalizedData);
      
      // Load related customer invoices for context
      await loadCustomerInvoices(normalizedData);
    } catch (error: any) {
      console.error('Error loading unpaid invoices:', error);
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load unpaid invoices');
      setInvoices([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadCustomerInvoices = async (supplierInvoices: SupplierInvoice[]) => {
    const customerInvoiceMap: Record<string, Invoice> = {};
    
    // Get unique job IDs
    const jobIds = new Set<string>();
    supplierInvoices.forEach(inv => {
      if (inv.po?.job?.id) {
        jobIds.add(inv.po.job.id);
      }
    });

    // Load customer invoices for each job
    for (const jobId of jobIds) {
      try {
        const invoices = await invoiceService.getInvoices({ jobId });
        if (invoices.length > 0) {
          customerInvoiceMap[jobId] = invoices[0]; // Get most recent invoice
        }
      } catch (error) {
        // Silently fail - customer invoice might not exist
      }
    }
    
    setCustomerInvoices(customerInvoiceMap);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadUnpaidInvoices();
  }, [loadUnpaidInvoices]);

  const toggleSelectInvoice = (invoiceId: string) => {
    const newSelected = new Set(selectedInvoices);
    if (newSelected.has(invoiceId)) {
      newSelected.delete(invoiceId);
    } else {
      newSelected.add(invoiceId);
    }
    setSelectedInvoices(newSelected);
  };

  const selectAll = () => {
    if (selectedInvoices.size === invoices.length) {
      setSelectedInvoices(new Set());
    } else {
      setSelectedInvoices(new Set(invoices.map(inv => inv.id)));
    }
  };

  const handleScheduleSelected = async () => {
    if (selectedInvoices.size === 0) {
      Alert.alert('No Selection', 'Please select at least one invoice to schedule');
      return;
    }

    const selectedCount = selectedInvoices.size;
    const totalAmount = invoices
      .filter(inv => selectedInvoices.has(inv.id))
      .reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0);

    Alert.alert(
      'Schedule Payments',
      `Schedule ${selectedCount} payment${selectedCount !== 1 ? 's' : ''} totaling $${(Number(totalAmount) || 0).toFixed(2)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Schedule',
          onPress: async () => {
            setScheduling(true);
            let successCount = 0;
            let failCount = 0;

            for (const invoiceId of selectedInvoices) {
              try {
                await supplierInvoiceService.scheduleSupplierInvoice(invoiceId);
                successCount++;
              } catch (error: any) {
                console.error(`Failed to schedule ${invoiceId}:`, error);
                failCount++;
              }
            }

            setScheduling(false);
            setSelectedInvoices(new Set());

            if (failCount === 0) {
              Alert.alert('Success', `Successfully scheduled ${successCount} payment${successCount !== 1 ? 's' : ''}`);
            } else {
              Alert.alert(
                'Partial Success',
                `Scheduled ${successCount} payment${successCount !== 1 ? 's' : ''}. ${failCount} failed.`
              );
            }

            await loadUnpaidInvoices();
          },
        },
      ]
    );
  };

  const handleScheduleSingle = async (invoice: SupplierInvoice) => {
    Alert.alert(
      'Schedule Payment',
      `Schedule payment for ${invoice.supplier?.name || 'Unknown Supplier'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Schedule',
          onPress: async () => {
            try {
              await supplierInvoiceService.scheduleSupplierInvoice(invoice.id);
              Alert.alert('Success', 'Payment scheduled');
              await loadUnpaidInvoices();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to schedule payment');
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

  const getCustomerInvoiceStatus = (invoice: SupplierInvoice): string | null => {
    if (!invoice.po?.job?.id) return null;
    const customerInvoice = customerInvoices[invoice.po.job.id];
    return customerInvoice?.status || null;
  };

  const canSchedule = (invoice: SupplierInvoice): boolean => {
    // Can schedule if customer invoice is paid, or if no customer invoice exists
    const customerStatus = getCustomerInvoiceStatus(invoice);
    return customerStatus === 'paid' || customerStatus === null;
  };

  const renderInvoice = ({ item }: { item: SupplierInvoice }) => {
    const overdue = isOverdue(item.dueDate);
    const isSelected = selectedInvoices.has(item.id);
    const customerStatus = getCustomerInvoiceStatus(item);
    const canScheduleThis = canSchedule(item);

    return (
      <TouchableOpacity
        style={[styles.invoiceItem, isSelected && styles.invoiceItemSelected]}
        onPress={() => toggleSelectInvoice(item.id)}
        onLongPress={() => navigation.navigate('SupplierInvoiceDetail', { invoiceId: item.id })}
      >
        <View style={styles.invoiceHeader}>
          <View style={styles.checkboxContainer}>
            <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
              {isSelected && <Text style={styles.checkboxCheck}>✓</Text>}
            </View>
          </View>
          <View style={styles.invoiceInfo}>
            <Text style={styles.invoiceNumber}>{item.invoiceNumber}</Text>
            <Text style={styles.supplierName}>{item.supplier?.name || 'Unknown Supplier'}</Text>
            {item.po && (
              <Text style={styles.poNumber}>PO: {item.po.poNumber}</Text>
            )}
            {item.po?.job && (
              <Text style={styles.jobNumber}>
                Job: {item.po.job.jobNumber || 'N/A'}
              </Text>
            )}
          </View>
          <Text style={[styles.amount, overdue && styles.overdueAmount]}>
            ${(Number(item.amount) || 0).toFixed(2)}
          </Text>
        </View>
        <View style={styles.invoiceDetails}>
          <View>
            <Text style={[styles.dueDate, overdue && styles.overdueText]}>
              Due: {formatDate(item.dueDate)}
            </Text>
            {overdue && (
              <Text style={styles.overdueLabel}>OVERDUE</Text>
            )}
            {customerStatus && (
              <Text style={[
                styles.customerStatus,
                customerStatus === 'paid' ? styles.customerStatusPaid : styles.customerStatusPending
              ]}>
                Customer Invoice: {customerStatus === 'paid' ? '✅ Paid' : customerStatus}
              </Text>
            )}
          </View>
        </View>
        {!canScheduleThis && customerStatus && customerStatus !== 'paid' && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              ⚠️ Customer invoice must be paid before scheduling
            </Text>
          </View>
        )}
        <View style={styles.invoiceActions}>
          <TouchableOpacity
            style={styles.viewButton}
            onPress={() => navigation.navigate('SupplierInvoiceDetail', { invoiceId: item.id })}
          >
            <Text style={styles.viewButtonText}>View Details</Text>
          </TouchableOpacity>
          {canScheduleThis && (isAdmin || isStaff) && (
            <TouchableOpacity
              style={styles.scheduleButton}
              onPress={() => handleScheduleSingle(item)}
            >
              <Text style={styles.scheduleButtonText}>Schedule</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const selectedTotal = invoices
    .filter(inv => selectedInvoices.has(inv.id))
    .reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0);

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
            <Text style={styles.headerTitle}>Schedule Payments</Text>
            <Text style={styles.headerSubtitle}>
              {invoices.length} unpaid invoice{invoices.length !== 1 ? 's' : ''} available
            </Text>
          </View>
          {invoices.length > 0 && (
            <TouchableOpacity
              style={styles.selectAllButton}
              onPress={selectAll}
            >
              <Text style={styles.selectAllButtonText}>
                {selectedInvoices.size === invoices.length ? 'Deselect All' : 'Select All'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {selectedInvoices.size > 0 && (
          <View style={styles.selectionSummary}>
            <Text style={styles.selectionSummaryText}>
              {selectedInvoices.size} selected • Total: ${(Number(selectedTotal) || 0).toFixed(2)}
            </Text>
            <TouchableOpacity
              style={[styles.scheduleSelectedButton, scheduling && styles.scheduleSelectedButtonDisabled]}
              onPress={handleScheduleSelected}
              disabled={scheduling}
            >
              {scheduling ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.scheduleSelectedButtonText}>
                  Schedule Selected ({selectedInvoices.size})
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      <FlatList
        data={invoices}
        renderItem={renderInvoice}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No unpaid supplier invoices</Text>
            <Text style={styles.emptySubtext}>
              All supplier invoices are either scheduled or paid
            </Text>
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
    marginBottom: 12,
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
  selectAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#007AFF',
  },
  selectAllButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  selectionSummary: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  selectionSummaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  scheduleSelectedButton: {
    backgroundColor: '#34C759',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  scheduleSelectedButtonDisabled: {
    opacity: 0.6,
  },
  scheduleSelectedButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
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
  invoiceItemSelected: {
    borderColor: '#007AFF',
    borderWidth: 2,
    backgroundColor: '#F0F8FF',
  },
  invoiceHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  checkboxContainer: {
    marginRight: 12,
    marginTop: 2,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  checkboxSelected: {
    backgroundColor: '#007AFF',
  },
  checkboxCheck: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  invoiceInfo: {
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
  poNumber: {
    fontSize: 14,
    color: '#999',
    marginBottom: 2,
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
  invoiceDetails: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginBottom: 12,
  },
  dueDate: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  overdueText: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  overdueLabel: {
    fontSize: 12,
    color: '#FF3B30',
    fontWeight: '600',
    marginTop: 2,
  },
  customerStatus: {
    fontSize: 12,
    marginTop: 4,
  },
  customerStatusPaid: {
    color: '#34C759',
    fontWeight: '600',
  },
  customerStatusPending: {
    color: '#FF9500',
    fontWeight: '600',
  },
  warningBox: {
    backgroundColor: '#FFF3E0',
    padding: 8,
    borderRadius: 6,
    marginBottom: 12,
  },
  warningText: {
    fontSize: 12,
    color: '#E65100',
  },
  invoiceActions: {
    flexDirection: 'row',
    gap: 8,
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
  scheduleButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#34C759',
    alignItems: 'center',
  },
  scheduleButtonText: {
    color: '#fff',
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

