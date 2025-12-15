/**
 * Invoice Detail Screen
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
  Modal,
  TextInput,
  Switch,
  RefreshControl,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import * as WebBrowser from 'expo-web-browser';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { invoiceService } from '../services/invoiceService';
import { Invoice } from '../types';
import { useAuth } from '../context/AuthContext';

export default function InvoiceDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { invoiceId } = route.params as { invoiceId: string };
  const { isAdmin } = useAuth();

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editShowLineItems, setEditShowLineItems] = useState(false);

  useEffect(() => {
    loadInvoice();
  }, [invoiceId]);

  const loadInvoice = async () => {
    try {
      const data = await invoiceService.getInvoice(invoiceId);
      setInvoice(data);
      setEditNotes(data.notes || '');
      setEditShowLineItems(data.showLineItems || false);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load invoice');
      if (!invoice) {
        navigation.goBack();
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadInvoice();
  };

  const handleApprove = async () => {
    if (!isAdmin) {
      Alert.alert('Access Denied', 'Only administrators can approve invoices');
      return;
    }

    setActionLoading(true);
    try {
      await invoiceService.approveInvoice(invoiceId);
      await loadInvoice();
      Alert.alert('Success', 'Invoice approved');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to approve invoice');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkPaid = async () => {
    setActionLoading(true);
    try {
      await invoiceService.markPaid(invoiceId);
      await loadInvoice();
      Alert.alert('Success', 'Invoice marked as paid');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to mark invoice as paid');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVoid = async () => {
    Alert.alert(
      'Void Invoice',
      'Are you sure you want to void this invoice? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Void',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await invoiceService.voidInvoice(invoiceId);
              await loadInvoice();
              Alert.alert('Success', 'Invoice voided');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to void invoice');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleEdit = async () => {
    if (!invoice || invoice.status !== 'draft') {
      Alert.alert('Cannot Edit', 'Only draft invoices can be edited.');
      return;
    }
    setIsEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    setActionLoading(true);
    try {
      await invoiceService.updateInvoice(invoiceId, {
        notes: editNotes,
        showLineItems: editShowLineItems,
      });
      await loadInvoice();
      Alert.alert('Success', 'Invoice updated successfully');
      setIsEditModalVisible(false);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to update invoice');
    } finally {
      setActionLoading(false);
    }
  };

  const handleViewDocument = async (format: 'pdf' | 'html') => {
    setActionLoading(true);
    try {
      const documentUrl = await invoiceService.getInvoiceDocument(invoiceId, format);
      await WebBrowser.openBrowserAsync(documentUrl);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to open document');
    } finally {
      setActionLoading(false);
    }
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
        <Text style={styles.errorText}>Invoice not found</Text>
      </View>
    );
  }

  const canApprove = isAdmin && invoice.status === 'draft';
  const canMarkPaid = invoice.status === 'sent' || invoice.status === 'overdue';
  const canVoid = invoice.status !== 'void' && invoice.status !== 'paid';

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
            <Text style={styles.customerName}>{invoice.job?.customer?.name || 'Unknown Customer'}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(invoice.status) }]}>
            <Text style={styles.statusText}>{getStatusLabel(invoice.status)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Invoice Information</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Job:</Text>
          <Text style={styles.infoValue}>{invoice.job?.jobNumber || 'N/A'}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Subtotal:</Text>
          <Text style={styles.infoValue}>${invoice.subtotal.toFixed(2)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Tax:</Text>
          <Text style={styles.infoValue}>${invoice.tax.toFixed(2)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Total:</Text>
          <Text style={[styles.infoValue, styles.totalAmount]}>${invoice.total.toFixed(2)}</Text>
        </View>
        {invoice.dueDate && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Due Date:</Text>
            <Text style={styles.infoValue}>{new Date(invoice.dueDate).toLocaleDateString()}</Text>
          </View>
        )}
        {invoice.notes && (
          <View style={styles.notesContainer}>
            <Text style={styles.infoLabel}>Notes:</Text>
            <Text style={styles.infoValue}>{invoice.notes}</Text>
          </View>
        )}
      </View>

      {invoice.lineItemsJson && Array.isArray(invoice.lineItemsJson) && invoice.lineItemsJson.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Line Items</Text>
          {invoice.lineItemsJson.map((item: any, index: number) => (
            <View key={index} style={styles.lineItem}>
              <Text style={styles.lineItemDescription}>{item.description}</Text>
              <Text style={styles.lineItemDetails}>
                {item.quantity} {item.unit} @ ${item.unitPrice?.toFixed(2) || '0.00'} ={' '}
                <Text style={styles.lineItemTotal}>${item.total?.toFixed(2) || '0.00'}</Text>
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dates</Text>
        <Text style={styles.text}>Created: {new Date(invoice.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(invoice.updatedAt).toLocaleString()}</Text>
        {invoice.issuedAt && <Text style={styles.text}>Issued: {new Date(invoice.issuedAt).toLocaleString()}</Text>}
        {invoice.paidAt && <Text style={styles.text}>Paid: {new Date(invoice.paidAt).toLocaleString()}</Text>}
      </View>

      <View style={styles.actions}>
        {canApprove && (
          <TouchableOpacity
            style={[styles.actionButton, styles.approveButton]}
            onPress={handleApprove}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Approve Invoice</Text>
            )}
          </TouchableOpacity>
        )}

        {canMarkPaid && (
          <TouchableOpacity
            style={[styles.actionButton, styles.markPaidButton]}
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

        {canVoid && (
          <TouchableOpacity
            style={[styles.actionButton, styles.voidButton]}
            onPress={handleVoid}
            disabled={actionLoading}
          >
            <Text style={[styles.actionButtonText, styles.voidButtonText]}>Void Invoice</Text>
          </TouchableOpacity>
        )}

        {invoice.status === 'draft' && (
          <TouchableOpacity
            style={[styles.actionButton, styles.editButton]}
            onPress={handleEdit}
            disabled={actionLoading}
          >
            <Text style={[styles.actionButtonText, styles.editButtonText]}>Edit Invoice</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.actionButton, styles.viewDocumentButton]}
          onPress={() => handleViewDocument('pdf')}
          disabled={actionLoading}
        >
          {actionLoading ? (
            <ActivityIndicator color="#007AFF" />
          ) : (
            <Text style={[styles.actionButtonText, styles.viewDocumentButtonText]}>View PDF Document</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.viewJobButton]}
          onPress={() => navigation.navigate('JobDetail', { jobId: invoice.jobId })}
        >
          <Text style={[styles.actionButtonText, styles.viewJobButtonText]}>View Job</Text>
        </TouchableOpacity>
      </View>

      <Modal
        animationType="slide"
        transparent={true}
        visible={isEditModalVisible}
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <View style={modalStyles.centeredView}>
          <View style={modalStyles.modalView}>
            <Text style={modalStyles.modalTitle}>Edit Invoice (Draft)</Text>
            <TextInput
              style={modalStyles.input}
              placeholder="Notes"
              value={editNotes}
              onChangeText={setEditNotes}
              multiline
            />
            <View style={modalStyles.switchContainer}>
              <Text style={modalStyles.switchLabel}>Show Line Items on Document</Text>
              <Switch
                value={editShowLineItems}
                onValueChange={setEditShowLineItems}
              />
            </View>
            <View style={modalStyles.buttonContainer}>
              <TouchableOpacity
                style={[modalStyles.button, modalStyles.buttonCancel]}
                onPress={() => setIsEditModalVisible(false)}
              >
                <Text style={modalStyles.textStyle}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[modalStyles.button, modalStyles.buttonSave]}
                onPress={handleSaveEdit}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={modalStyles.textStyle}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    draft: '#8E8E93',
    sent: '#007AFF',
    paid: '#34C759',
    overdue: '#FF3B30',
    void: '#8E8E93',
  };
  return colors[status] || '#8E8E93';
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Draft',
    sent: 'Sent',
    paid: 'Paid',
    overdue: 'Overdue',
    void: 'Void',
  };
  return labels[status] || status;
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
  invoiceNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  customerName: {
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
  totalAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#007AFF',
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
  approveButton: {
    backgroundColor: '#007AFF',
  },
  markPaidButton: {
    backgroundColor: '#34C759',
  },
  voidButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  viewJobButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  voidButtonText: {
    color: '#FF3B30',
  },
  viewJobButtonText: {
    color: '#007AFF',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
  },
  editButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  editButtonText: {
    color: '#007AFF',
  },
  viewDocumentButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  viewDocumentButtonText: {
    color: '#007AFF',
  },
  notesContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  lineItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  lineItemDescription: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  lineItemDetails: {
    fontSize: 14,
    color: '#666',
  },
  lineItemTotal: {
    fontWeight: '600',
    color: '#007AFF',
  },
});

const modalStyles = StyleSheet.create({
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalView: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#333',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  switchLabel: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonCancel: {
    backgroundColor: '#f0f0f0',
  },
  buttonSave: {
    backgroundColor: '#007AFF',
  },
  textStyle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});


