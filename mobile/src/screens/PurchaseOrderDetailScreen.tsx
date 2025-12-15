/**
 * Purchase Order Detail Screen
 * View and manage purchase order details, status, and line items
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
import { purchaseOrdersService } from '../services/purchaseOrdersService';
import { PurchaseOrder } from '../types';
import { useAuth } from '../context/AuthContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PurchaseOrderDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { poId } = route.params as { poId: string };
  const { isAdmin, isStaff } = useAuth();

  const [po, setPO] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [materials, setMaterials] = useState<any[]>([]);

  useEffect(() => {
    loadPurchaseOrder();
    loadMaterials();
  }, [poId]);

  const loadPurchaseOrder = async () => {
    try {
      const data = await purchaseOrdersService.getPurchaseOrder(poId);
      setPO(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load purchase order');
      navigation.goBack();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadMaterials = async () => {
    try {
      const data = await purchaseOrdersService.getPurchaseOrderMaterials(poId);
      setMaterials(data);
    } catch (error: any) {
      console.error('Failed to load materials:', error);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadPurchaseOrder();
    loadMaterials();
  };

  const handleIssue = async () => {
    Alert.alert(
      'Issue Purchase Order',
      'Are you sure you want to issue this purchase order?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Issue',
          onPress: async () => {
            setActionLoading(true);
            try {
              await purchaseOrdersService.issuePurchaseOrder(poId);
              await loadPurchaseOrder();
              Alert.alert('Success', 'Purchase order issued');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to issue purchase order');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleReceive = async () => {
    Alert.alert(
      'Receive Purchase Order',
      'Mark this purchase order as received?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Receive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await purchaseOrdersService.receivePurchaseOrder(poId);
              await loadPurchaseOrder();
              Alert.alert('Success', 'Purchase order marked as received');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to receive purchase order');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleCancel = async () => {
    Alert.alert(
      'Cancel Purchase Order',
      'Are you sure you want to cancel this purchase order? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Cancel PO',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await purchaseOrdersService.cancelPurchaseOrder(poId);
              await loadPurchaseOrder();
              Alert.alert('Success', 'Purchase order cancelled');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to cancel purchase order');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleDelete = async () => {
    if (po?.status !== 'draft') {
      Alert.alert('Cannot Delete', 'Only draft purchase orders can be deleted.');
      return;
    }

    Alert.alert(
      'Delete Purchase Order',
      'Are you sure you want to delete this purchase order? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await purchaseOrdersService.deletePurchaseOrder(poId);
              Alert.alert('Success', 'Purchase order deleted', [
                { text: 'OK', onPress: () => navigation.goBack() },
              ]);
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to delete purchase order');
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

  if (!po) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Purchase order not found</Text>
      </View>
    );
  }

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

  const canIssue = po.status === 'draft' && (isAdmin || isStaff);
  const canReceive = po.status === 'issued' && (isAdmin || isStaff);
  const canCancel = (po.status === 'draft' || po.status === 'issued') && (isAdmin || isStaff);
  const canDelete = po.status === 'draft' && (isAdmin || isStaff);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.poNumber}>{po.poNumber}</Text>
            <Text style={styles.supplierName}>{po.supplier?.name || 'Unknown Supplier'}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(po.status) }]}>
            <Text style={styles.statusText}>{getStatusLabel(po.status)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Purchase Order Information</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Supplier:</Text>
          <Text style={styles.infoValue}>{po.supplier?.name || 'N/A'}</Text>
        </View>
        {po.job && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Job:</Text>
            <TouchableOpacity onPress={() => navigation.navigate('JobDetail', { jobId: po.job!.id })}>
              <Text style={[styles.infoValue, styles.linkText]}>
                {po.job.jobNumber || 'View Job'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {po.totalCost && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Total Cost:</Text>
            <Text style={[styles.infoValue, styles.totalCost]}>${po.totalCost.toFixed(2)}</Text>
          </View>
        )}
        {po.expectedAt && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Expected Delivery:</Text>
            <Text style={styles.infoValue}>{new Date(po.expectedAt).toLocaleDateString()}</Text>
          </View>
        )}
      </View>

      {materials.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Line Items ({materials.length})</Text>
          {materials.map((material, index) => (
            <View key={material.id || index} style={styles.lineItem}>
              <View style={styles.lineItemHeader}>
                <Text style={styles.lineItemDescription}>
                  {material.part?.name || material.part?.description || 'Unknown Part'}
                </Text>
                <Text style={styles.lineItemTotal}>
                  ${((material.quantity || 0) * (material.unitCost || 0)).toFixed(2)}
                </Text>
              </View>
              <View style={styles.lineItemDetails}>
                <Text style={styles.lineItemDetail}>
                  Qty: {material.quantity || 0} × ${(material.unitCost || 0).toFixed(2)}
                </Text>
                {material.notes && (
                  <Text style={styles.lineItemNotes}>{material.notes}</Text>
                )}
              </View>
            </View>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dates</Text>
        <Text style={styles.text}>Created: {new Date(po.createdAt).toLocaleString()}</Text>
        {po.issuedAt && (
          <Text style={styles.text}>Issued: {new Date(po.issuedAt).toLocaleString()}</Text>
        )}
        {po.receivedAt && (
          <Text style={styles.text}>Received: {new Date(po.receivedAt).toLocaleString()}</Text>
        )}
        <Text style={styles.text}>Updated: {new Date(po.updatedAt).toLocaleString()}</Text>
      </View>

      {po.supplierInvoices && po.supplierInvoices.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Related Supplier Invoices</Text>
          {po.supplierInvoices.map((invoice: any) => (
            <View key={invoice.id} style={styles.invoiceItem}>
              <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
              <Text style={styles.invoiceAmount}>${invoice.amount?.toFixed(2) || '0.00'}</Text>
              <View style={[styles.invoiceStatusBadge, { backgroundColor: getStatusColor(invoice.status || 'unpaid') }]}>
                <Text style={styles.invoiceStatusText}>{invoice.status || 'Unpaid'}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        {canIssue && (
          <TouchableOpacity
            style={[styles.actionButton, styles.issueButton]}
            onPress={handleIssue}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Issue Purchase Order</Text>
            )}
          </TouchableOpacity>
        )}

        {canReceive && (
          <TouchableOpacity
            style={[styles.actionButton, styles.receiveButton]}
            onPress={handleReceive}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Mark as Received</Text>
            )}
          </TouchableOpacity>
        )}

        {canCancel && (
          <TouchableOpacity
            style={[styles.actionButton, styles.cancelButton]}
            onPress={handleCancel}
            disabled={actionLoading}
          >
            <Text style={[styles.actionButtonText, styles.cancelButtonText]}>Cancel Purchase Order</Text>
          </TouchableOpacity>
        )}

        {canDelete && (
          <TouchableOpacity
            style={[styles.actionButton, styles.deleteButton]}
            onPress={handleDelete}
            disabled={actionLoading}
          >
            <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete Purchase Order</Text>
          </TouchableOpacity>
        )}

        {po.job && (
          <TouchableOpacity
            style={[styles.actionButton, styles.viewJobButton]}
            onPress={() => navigation.navigate('JobDetail', { jobId: po.job!.id })}
          >
            <Text style={[styles.actionButtonText, styles.viewJobButtonText]}>View Job</Text>
          </TouchableOpacity>
        )}

        {po.supplier && (
          <TouchableOpacity
            style={[styles.actionButton, styles.viewSupplierButton]}
            onPress={() => navigation.navigate('SupplierDetail', { supplierId: po.supplier!.id })}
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
  },
  poNumber: {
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
  linkText: {
    color: '#007AFF',
  },
  totalCost: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  text: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  lineItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  lineItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  lineItemDescription: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    flex: 1,
  },
  lineItemTotal: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  lineItemDetails: {
    marginTop: 4,
  },
  lineItemDetail: {
    fontSize: 14,
    color: '#666',
  },
  lineItemNotes: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    fontStyle: 'italic',
  },
  invoiceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  invoiceNumber: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    flex: 1,
  },
  invoiceAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
    marginRight: 12,
  },
  invoiceStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  invoiceStatusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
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
  issueButton: {
    backgroundColor: '#007AFF',
  },
  receiveButton: {
    backgroundColor: '#34C759',
  },
  cancelButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF9500',
  },
  deleteButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  viewJobButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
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
  cancelButtonText: {
    color: '#FF9500',
  },
  deleteButtonText: {
    color: '#FF3B30',
  },
  viewJobButtonText: {
    color: '#007AFF',
  },
  viewSupplierButtonText: {
    color: '#5856D6',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
  },
});

