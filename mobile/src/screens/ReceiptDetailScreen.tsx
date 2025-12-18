/**
 * Receipt Detail Screen
 * View receipt details, extracted data, and assign to invoices/jobs
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { receiptService, Receipt, ReceiptAssignment } from '../services/receiptService';
import { getReceiptImageUrl } from '../services/receiptService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type ReceiptDetailRouteProp = RouteProp<RootStackParamList, 'ReceiptDetail'>;

export default function ReceiptDetailScreen() {
  const route = useRoute<ReceiptDetailRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { receiptId } = route.params;

  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [assignments, setAssignments] = useState<ReceiptAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAssignments, setShowAssignments] = useState(false);
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    loadReceipt();
    loadAssignments();
  }, [receiptId]);

  const loadReceipt = async () => {
    try {
      setLoading(true);
      const data = await receiptService.getReceipt(receiptId);
      setReceipt(data);
    } catch (error: any) {
      console.error('Error loading receipt:', error);
      Alert.alert('Error', error.message || 'Failed to load receipt');
    } finally {
      setLoading(false);
    }
  };

  const loadAssignments = async () => {
    try {
      const data = await receiptService.findReceiptAssignments(receiptId);
      setAssignments(data);
    } catch (error: any) {
      console.error('Error loading assignments:', error);
    }
  };

  const handleAssign = async (type: 'invoice' | 'supplier-invoice' | 'job', id: string) => {
    try {
      setAssigning(true);
      await receiptService.assignReceipt(receiptId, type, id);
      Alert.alert('Success', 'Receipt assigned successfully!');
      await loadReceipt();
      setShowAssignments(false);
    } catch (error: any) {
      console.error('Error assigning receipt:', error);
      Alert.alert('Error', error.message || 'Failed to assign receipt');
    } finally {
      setAssigning(false);
    }
  };

  const handleReprocess = async () => {
    try {
      setLoading(true);
      await receiptService.reprocessReceipt(receiptId);
      Alert.alert('Success', 'Receipt reprocessed successfully!');
      await loadReceipt();
    } catch (error: any) {
      console.error('Error reprocessing receipt:', error);
      Alert.alert('Error', error.message || 'Failed to reprocess receipt');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !receipt) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!receipt) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Receipt not found</Text>
      </View>
    );
  }

  const extractedData = receipt.extractedDataJson as any;

  return (
    <ScrollView style={styles.container}>
      {/* Receipt Image */}
      <Image
        source={{ uri: getReceiptImageUrl(receipt.id) }}
        style={styles.receiptImage}
        resizeMode="contain"
      />

      {/* Extracted Data */}
      {extractedData && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Extracted Information</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Merchant:</Text>
            <Text style={styles.infoValue}>{extractedData.merchant || 'Unknown'}</Text>
          </View>
          {extractedData.date && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Date:</Text>
              <Text style={styles.infoValue}>
                {new Date(extractedData.date).toLocaleDateString()}
              </Text>
            </View>
          )}
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Total:</Text>
            <Text style={[styles.infoValue, styles.totalAmount]}>
              ${(extractedData.total || 0).toFixed(2)}
            </Text>
          </View>
          {extractedData.subtotal && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Subtotal:</Text>
              <Text style={styles.infoValue}>${extractedData.subtotal.toFixed(2)}</Text>
            </View>
          )}
          {extractedData.tax && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Tax:</Text>
              <Text style={styles.infoValue}>${extractedData.tax.toFixed(2)}</Text>
            </View>
          )}
          {extractedData.receiptNumber && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Receipt #:</Text>
              <Text style={styles.infoValue}>{extractedData.receiptNumber}</Text>
            </View>
          )}
        </View>
      )}

      {/* Categorization */}
      {receipt.category && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Categorization</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Category:</Text>
            <Text style={styles.infoValue}>{receipt.category}</Text>
          </View>
          {receipt.accountCode && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Account Code:</Text>
              <Text style={styles.infoValue}>{receipt.accountCode}</Text>
            </View>
          )}
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Tax Deductible:</Text>
            <Text style={styles.infoValue}>{receipt.taxDeductible ? 'Yes' : 'No'}</Text>
          </View>
          {receipt.categorizationNotes && (
            <View style={styles.notesContainer}>
              <Text style={styles.notesLabel}>Notes:</Text>
              <Text style={styles.notesText}>{receipt.categorizationNotes}</Text>
            </View>
          )}
        </View>
      )}

      {/* Assignment */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Assignment</Text>
        {receipt.assignedToInvoice && (
          <View style={styles.assignmentCard}>
            <Text style={styles.assignmentLabel}>Assigned to Invoice:</Text>
            <Text style={styles.assignmentValue}>
              {receipt.assignedToInvoice.invoiceNumber}
            </Text>
          </View>
        )}
        {receipt.assignedToSupplierInvoice && (
          <View style={styles.assignmentCard}>
            <Text style={styles.assignmentLabel}>Assigned to Supplier Invoice:</Text>
            <Text style={styles.assignmentValue}>
              {receipt.assignedToSupplierInvoice.invoiceNumber}
            </Text>
          </View>
        )}
        {receipt.assignedToJob && (
          <View style={styles.assignmentCard}>
            <Text style={styles.assignmentLabel}>Assigned to Job:</Text>
            <Text style={styles.assignmentValue}>
              {receipt.assignedToJob.jobNumber || 'N/A'}
            </Text>
          </View>
        )}
        {!receipt.assignedToInvoice && !receipt.assignedToSupplierInvoice && !receipt.assignedToJob && (
          <Text style={styles.unassignedText}>Not assigned</Text>
        )}
      </View>

      {/* Actions */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.actionButton, styles.assignButton]}
          onPress={() => setShowAssignments(true)}
        >
          <Text style={styles.actionButtonText}>Assign Receipt</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.reprocessButton]}
          onPress={handleReprocess}
          disabled={loading}
        >
          <Text style={styles.actionButtonText}>Reprocess</Text>
        </TouchableOpacity>
      </View>

      {/* Assignments Modal */}
      <Modal
        visible={showAssignments}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAssignments(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Assign Receipt</Text>
            <ScrollView>
              {assignments && (
                <>
                  {assignments.invoices.length > 0 && (
                    <View style={styles.assignmentsSection}>
                      <Text style={styles.assignmentsSectionTitle}>Invoices</Text>
                      {assignments.invoices.map((inv) => (
                        <TouchableOpacity
                          key={inv.id}
                          style={styles.assignmentOption}
                          onPress={() => handleAssign('invoice', inv.id)}
                          disabled={assigning}
                        >
                          <Text style={styles.assignmentOptionText}>
                            {inv.invoiceNumber} - ${inv.total.toFixed(2)}
                          </Text>
                          <Text style={styles.matchScore}>
                            Match: {inv.matchScore}%
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  {assignments.supplierInvoices.length > 0 && (
                    <View style={styles.assignmentsSection}>
                      <Text style={styles.assignmentsSectionTitle}>Supplier Invoices</Text>
                      {assignments.supplierInvoices.map((si) => (
                        <TouchableOpacity
                          key={si.id}
                          style={styles.assignmentOption}
                          onPress={() => handleAssign('supplier-invoice', si.id)}
                          disabled={assigning}
                        >
                          <Text style={styles.assignmentOptionText}>
                            {si.invoiceNumber} - ${si.amount.toFixed(2)}
                          </Text>
                          <Text style={styles.matchScore}>
                            Match: {si.matchScore}%
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  {assignments.jobs.length > 0 && (
                    <View style={styles.assignmentsSection}>
                      <Text style={styles.assignmentsSectionTitle}>Jobs</Text>
                      {assignments.jobs.map((job) => (
                        <TouchableOpacity
                          key={job.id}
                          style={styles.assignmentOption}
                          onPress={() => handleAssign('job', job.id)}
                          disabled={assigning}
                        >
                          <Text style={styles.assignmentOptionText}>
                            Job {job.jobNumber}
                          </Text>
                          <Text style={styles.matchScore}>
                            Match: {job.matchScore}%
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowAssignments(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: '#FF3B30',
    fontSize: 16,
  },
  receiptImage: {
    width: '100%',
    height: 400,
    backgroundColor: '#1C1C1E',
  },
  section: {
    padding: 16,
    backgroundColor: '#1C1C1E',
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#2C2C2E',
  },
  sectionTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  infoLabel: {
    color: '#8E8E93',
    fontSize: 16,
  },
  infoValue: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '500',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: '#34C759',
  },
  notesContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
  },
  notesLabel: {
    color: '#8E8E93',
    fontSize: 14,
    marginBottom: 4,
  },
  notesText: {
    color: '#FFF',
    fontSize: 14,
  },
  assignmentCard: {
    padding: 12,
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
    marginBottom: 8,
  },
  assignmentLabel: {
    color: '#8E8E93',
    fontSize: 14,
    marginBottom: 4,
  },
  assignmentValue: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  unassignedText: {
    color: '#8E8E93',
    fontSize: 16,
    fontStyle: 'italic',
  },
  actionsContainer: {
    padding: 16,
    gap: 12,
  },
  actionButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  assignButton: {
    backgroundColor: '#007AFF',
  },
  reprocessButton: {
    backgroundColor: '#34C759',
  },
  actionButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalTitle: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 20,
  },
  assignmentsSection: {
    marginBottom: 24,
  },
  assignmentsSectionTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  assignmentOption: {
    padding: 16,
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    marginBottom: 8,
  },
  assignmentOptionText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  matchScore: {
    color: '#8E8E93',
    fontSize: 12,
  },
  closeButton: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});









