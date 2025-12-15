/**
 * Supplier Invoice Detail Screen
 * View and manage supplier invoice details and status
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { supplierInvoiceService, SupplierInvoice } from '../services/supplierInvoiceService';
import { paymentService } from '../services/paymentService';
import { invoiceService, Invoice } from '../services/invoiceService';
import { useAuth } from '../context/AuthContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SupplierInvoiceDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { invoiceId } = route.params as { invoiceId: string };
  const { isAdmin, isStaff } = useAuth();

  const [invoice, setInvoice] = useState<SupplierInvoice | null>(null);
  const [customerInvoice, setCustomerInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadSupplierInvoice();
  }, [invoiceId]);

  const loadSupplierInvoice = async () => {
    try {
      const data = await supplierInvoiceService.getSupplierInvoice(invoiceId);
      setInvoice(data);
      
      // Load related customer invoice if job exists
      if (data.po?.job?.id) {
        try {
          const invoices = await invoiceService.getInvoices({ jobId: data.po.job.id });
          if (invoices.length > 0) {
            setCustomerInvoice(invoices[0]); // Get the most recent invoice
          }
        } catch (error) {
          // Customer invoice not found or error - that's okay
          console.log('No customer invoice found for this job');
        }
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load supplier invoice');
      navigation.goBack();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadSupplierInvoice();
  };

  const handleSchedule = async () => {
    Alert.alert(
      'Schedule Payment',
      'Schedule this invoice for payment? This will mark it as ready to pay once customer payment is received.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Schedule',
          onPress: async () => {
            setActionLoading(true);
            try {
              await supplierInvoiceService.scheduleSupplierInvoice(invoiceId);
              await loadSupplierInvoice();
              Alert.alert('Success', 'Invoice scheduled for payment');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to schedule invoice');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleUnschedule = async () => {
    Alert.alert(
      'Unschedule Payment',
      'Move this invoice back to unpaid status?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unschedule',
          onPress: async () => {
            setActionLoading(true);
            try {
              await paymentService.unschedulePayment(invoiceId);
              await loadSupplierInvoice();
              Alert.alert('Success', 'Invoice unscheduled');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to unschedule invoice');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleMarkPaid = async () => {
    Alert.alert(
      'Mark as Paid',
      'Mark this invoice as paid?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Paid',
          onPress: async () => {
            setActionLoading(true);
            try {
              await supplierInvoiceService.markSupplierInvoicePaid(invoiceId);
              await loadSupplierInvoice();
              Alert.alert('Success', 'Invoice marked as paid');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to mark invoice as paid');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleDelete = async () => {
    if (invoice?.status !== 'unpaid') {
      Alert.alert('Cannot Delete', 'Only unpaid invoices can be deleted.');
      return;
    }

    Alert.alert(
      'Delete Supplier Invoice',
      'Are you sure you want to delete this invoice? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await supplierInvoiceService.deleteSupplierInvoice(invoiceId);
              Alert.alert('Success', 'Invoice deleted', [
                { text: 'OK', onPress: () => navigation.goBack() },
              ]);
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to delete invoice');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!invoice) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Supplier invoice not found</Text>
      </View>
    );
  }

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

  const isOverdue = invoice.status !== 'paid' && new Date(invoice.dueDate) < new Date();

  const canSchedule = invoice.status === 'unpaid' && (isAdmin || isStaff);
  const canUnschedule = invoice.status === 'scheduled' && (isAdmin || isStaff);
  const canMarkPaid = (invoice.status === 'unpaid' || invoice.status === 'scheduled') && (isAdmin || isStaff);
  const canDelete = invoice.status === 'unpaid' && (isAdmin || isStaff);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
            <Text style={styles.supplierName}>{invoice.supplier?.name || 'Unknown Supplier'}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(invoice.status) }]}>
            <Text style={styles.statusText}>{getStatusLabel(invoice.status)}</Text>
          </View>
        </View>
        {isOverdue && (
          <View style={styles.overdueBanner}>
            <Text style={styles.overdueBannerText}>⚠️ OVERDUE</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Invoice Information</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Amount:</Text>
          <Text style={[styles.infoValue, styles.amountValue]}>${invoice.amount.toFixed(2)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Due Date:</Text>
          <Text style={[styles.infoValue, isOverdue && styles.overdueText]}>
            {new Date(invoice.dueDate).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
        </View>
        {invoice.po && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Purchase Order:</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('PurchaseOrderDetail', { poId: invoice.po!.id })}
            >
              <Text style={[styles.infoValue, styles.linkText]}>
                {invoice.po.poNumber}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {invoice.po?.job && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Job:</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('JobDetail', { jobId: invoice.po!.job!.id })}
            >
              <Text style={[styles.infoValue, styles.linkText]}>
                {invoice.po.job.jobNumber || 'View Job'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {invoice.status === 'scheduled' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment Scheduling</Text>
          <View style={styles.schedulingInfo}>
            <Text style={styles.schedulingText}>
              ✅ This invoice is scheduled for payment
            </Text>
            <Text style={styles.schedulingSubtext}>
              Payment will be processed once the related customer invoice is paid.
            </Text>
            {customerInvoice && (
              <View style={styles.customerInvoiceLink}>
                <Text style={styles.schedulingSubtext}>
                  Related Customer Invoice:
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('InvoiceDetail', { invoiceId: customerInvoice.id })}
                >
                  <Text style={[styles.linkText, styles.customerInvoiceNumber]}>
                    {customerInvoice.invoiceNumber} - {customerInvoice.status === 'paid' ? '✅ Paid' : `Status: ${customerInvoice.status}`}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      )}

      {customerInvoice && invoice.status !== 'scheduled' && invoice.status !== 'paid' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Related Customer Invoice</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Invoice:</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('InvoiceDetail', { invoiceId: customerInvoice.id })}
            >
              <Text style={[styles.infoValue, styles.linkText]}>
                {customerInvoice.invoiceNumber}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Status:</Text>
            <Text style={[styles.infoValue, customerInvoice.status === 'paid' ? styles.paidStatus : styles.pendingStatus]}>
              {customerInvoice.status === 'paid' ? '✅ Paid' : customerInvoice.status}
            </Text>
          </View>
          {customerInvoice.status === 'paid' && (
            <View style={styles.schedulingHint}>
              <Text style={styles.schedulingHintText}>
                💡 Customer invoice is paid. You can schedule this supplier invoice for payment.
              </Text>
            </View>
          )}
        </View>
      )}

      {invoice.quickbooksId && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>QuickBooks Integration</Text>
          <Text style={styles.text}>QuickBooks ID: {invoice.quickbooksId}</Text>
          {invoice.quickbooksSyncStatus && (
            <Text style={styles.text}>
              Sync Status: {invoice.quickbooksSyncStatus}
            </Text>
          )}
          {invoice.quickbooksSyncedAt && (
            <Text style={styles.text}>
              Synced: {new Date(invoice.quickbooksSyncedAt).toLocaleString()}
            </Text>
          )}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dates</Text>
        <Text style={styles.text}>Created: {new Date(invoice.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(invoice.updatedAt).toLocaleString()}</Text>
      </View>

      <View style={styles.actions}>
        {canSchedule && (
          <TouchableOpacity
            style={[styles.actionButton, styles.scheduleButton]}
            onPress={handleSchedule}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Schedule Payment</Text>
            )}
          </TouchableOpacity>
        )}

        {canUnschedule && (
          <TouchableOpacity
            style={[styles.actionButton, styles.unscheduleButton]}
            onPress={handleUnschedule}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Unschedule Payment</Text>
            )}
          </TouchableOpacity>
        )}

        {canMarkPaid && (
          <TouchableOpacity
            style={[styles.actionButton, styles.paidButton]}
            onPress={handleMarkPaid}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Mark as Paid</Text>
            )}
          </TouchableOpacity>
        )}

        {canDelete && (
          <TouchableOpacity
            style={[styles.actionButton, styles.deleteButton]}
            onPress={handleDelete}
            disabled={actionLoading}
          >
            <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete Invoice</Text>
          </TouchableOpacity>
        )}

        {invoice.supplier && (
          <TouchableOpacity
            style={[styles.actionButton, styles.viewSupplierButton]}
            onPress={() => navigation.navigate('SupplierDetail', { supplierId: invoice.supplier!.id })}
          >
            <Text style={[styles.actionButtonText, styles.viewSupplierButtonText]}>View Supplier</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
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
  invoiceNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  supplierName: {
    fontSize: 16,
    color: '#666',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  overdueBanner: {
    backgroundColor: '#FF3B30',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  overdueBannerText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 16,
    color: '#666',
  },
  infoValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  amountValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  linkText: {
    color: '#007AFF',
  },
  overdueText: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  text: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  actions: {
    padding: 20,
    gap: 12,
  },
  actionButton: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  scheduleButton: {
    backgroundColor: '#007AFF',
  },
  paidButton: {
    backgroundColor: '#34C759',
  },
  deleteButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  viewSupplierButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#5856D6',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButtonText: {
    color: '#FF3B30',
  },
  viewSupplierButtonText: {
    color: '#5856D6',
  },
  unscheduleButton: {
    backgroundColor: '#FF9500',
  },
  schedulingInfo: {
    backgroundColor: '#E8F5E9',
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  schedulingText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2E7D32',
    marginBottom: 8,
  },
  schedulingSubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  customerInvoiceLink: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#C8E6C9',
  },
  customerInvoiceNumber: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 4,
  },
  schedulingHint: {
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
  },
  schedulingHintText: {
    fontSize: 14,
    color: '#E65100',
  },
  paidStatus: {
    color: '#34C759',
    fontWeight: '600',
  },
  pendingStatus: {
    color: '#FF9500',
    fontWeight: '600',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
  },
});

