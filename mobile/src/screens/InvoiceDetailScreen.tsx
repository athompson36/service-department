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
import { emailService, Email } from '../services/emailService';
import { paymentService } from '../services/paymentService';
import { Invoice, SupplierInvoice } from '../types';
import { useAuth } from '../context/AuthContext';
import EmailTemplateSelector, { EmailTemplate } from '../components/EmailTemplateSelector';

export default function InvoiceDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { invoiceId } = route.params as { invoiceId: string };
  const { isAdmin, user } = useAuth();

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editShowLineItems, setEditShowLineItems] = useState(false);
  const [emailModalVisible, setEmailModalVisible] = useState(false);
  const [emailDraft, setEmailDraft] = useState<Email | null>(null);
  const [creatingEmail, setCreatingEmail] = useState(false);
  const [emailDrafts, setEmailDrafts] = useState<Email[]>([]);
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvoice[]>([]);
  const [loadingSupplierInvoices, setLoadingSupplierInvoices] = useState(false);
  const [templateSelectorVisible, setTemplateSelectorVisible] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);

  useEffect(() => {
    loadInvoice();
    loadEmailDrafts();
  }, [invoiceId]);

  useEffect(() => {
    // Load supplier invoices if invoice is paid and has a job
    if (invoice?.status === 'paid' && invoice.job?.id) {
      loadSupplierInvoices();
    }
  }, [invoice]);

  const loadEmailDrafts = async () => {
    try {
      const drafts = await emailService.getEmails({ relatedInvoiceId: invoiceId });
      setEmailDrafts(drafts);
    } catch (error) {
      // Silently fail - drafts are optional
      console.error('Failed to load email drafts:', error);
    }
  };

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

  const loadSupplierInvoices = async () => {
    if (!invoice?.job?.id) return;
    try {
      setLoadingSupplierInvoices(true);
      const result = await paymentService.getJobSupplierInvoices(invoice.job.id);
      setSupplierInvoices(result.data);
    } catch (error: any) {
      console.error('Failed to load supplier invoices:', error);
      // Don't show error - this is optional info
    } finally {
      setLoadingSupplierInvoices(false);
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
      // Navigate to in-app PDF viewer instead of opening in browser
      navigation.navigate('PDFViewer', {
        url: documentUrl,
        title: `Invoice ${invoice?.invoiceNumber || invoiceId}`,
      });
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load document');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSend = async () => {
    if (!invoice) return;

    // Check if billing email exists
    const billingEmail = invoice.billingProfile?.billingEmail || invoice.job?.customer?.primaryEmail;
    if (!billingEmail) {
      Alert.alert(
        'Missing Email',
        'Billing email is required to send the invoice. Please add a billing email to the customer or billing profile.',
        [{ text: 'OK' }]
      );
      return;
    }

    // Check if there's an existing draft
    const existingDraft = emailDrafts.find(e => e.status === 'draft' || e.status === 'pending_approval');
    if (existingDraft) {
      // Load existing draft
      try {
        const draft = await emailService.getEmail(existingDraft.id);
        setEmailDraft(draft);
        setEmailTo(draft.to);
        setEmailSubject(draft.subject);
        setEmailBody(draft.bodyText || draft.bodyHtml || '');
        setEditingEmail(false);
        setEmailModalVisible(true);
      } catch (error: any) {
        Alert.alert('Error', 'Failed to load email draft. Creating new draft...');
        // Show template selector for new draft
        setTemplateSelectorVisible(true);
      }
    } else {
      // Show template selector first
      setTemplateSelectorVisible(true);
    }
  };

  const createNewEmailDraft = async (template?: EmailTemplate) => {
    if (!invoice) return;
    setCreatingEmail(true);
    try {
      const draft = await emailService.createInvoiceEmailDraft(invoiceId, {
        includeDocument: true,
        documentFormat: 'pdf',
      });
      setEmailDraft(draft);
      setEmailTo(draft.to);
      
      // If custom template selected, allow user to edit from scratch
      if (template?.id === 'custom') {
        setEmailSubject('');
        setEmailBody('');
        setEditingEmail(true);
      } else {
        setEmailSubject(draft.subject);
        setEmailBody(draft.bodyText || draft.bodyHtml || '');
        setEditingEmail(false);
      }
      
      setEmailModalVisible(true);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to create email draft');
    } finally {
      setCreatingEmail(false);
    }
  };

  const handleTemplateSelect = async (template: EmailTemplate) => {
    setSelectedTemplate(template);
    setTemplateSelectorVisible(false);
    await createNewEmailDraft(template);
  };

  const handleUpdateEmailDraft = async () => {
    if (!emailDraft) return;

    setActionLoading(true);
    try {
      const updated = await emailService.updateEmail(emailDraft.id, {
        to: emailTo,
        subject: emailSubject,
        bodyText: emailBody,
        bodyHtml: emailBody, // For simplicity, using same text for HTML
      });
      setEmailDraft(updated);
      setEditingEmail(false);
      await loadEmailDrafts();
      Alert.alert('Success', 'Email draft updated');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to update email draft');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendEmail = async () => {
    if (!emailDraft) return;

    // If editing, save changes first
    if (editingEmail) {
      await handleUpdateEmailDraft();
      // Reload draft to get updated version
      const updated = await emailService.getEmail(emailDraft.id);
      setEmailDraft(updated);
    }

    setActionLoading(true);
    try {
      // If email requires approval and user is admin, approve it first
      if (emailDraft.requiresApproval && isAdmin && user?.id) {
        await emailService.approveEmail(emailDraft.id, user.id);
      }

      // Send the email
      const result = await emailService.sendEmail(emailDraft.id, !emailDraft.requiresApproval || isAdmin);

      if (result.success) {
        // Also update invoice status to 'sent' if needed
        await loadInvoice();
        await loadEmailDrafts();
        setEmailModalVisible(false);
        setEmailDraft(null);
        Alert.alert('Success', 'Invoice email sent successfully');
      } else {
        Alert.alert('Error', result.error || 'Failed to send email');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to send email');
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
  const canSend = invoice.status === 'draft' || invoice.status === 'approved';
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
          <Text style={styles.infoValue}>${(invoice.subtotal || 0).toFixed(2)}</Text>
        </View>
        {invoice.tax && invoice.tax > 0 && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Tax:</Text>
            <Text style={styles.infoValue}>${(invoice.tax || 0).toFixed(2)}</Text>
          </View>
        )}
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Total:</Text>
          <Text style={[styles.infoValue, styles.totalAmount]}>${(invoice.total || 0).toFixed(2)}</Text>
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

      {invoice.status === 'paid' && invoice.job?.id && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment Scheduling</Text>
          <View style={styles.paymentFlowInfo}>
            <Text style={styles.paymentFlowText}>
              ✅ Customer payment received
            </Text>
            <Text style={styles.paymentFlowSubtext}>
              Supplier invoices for this job have been automatically scheduled for payment.
            </Text>
            {loadingSupplierInvoices ? (
              <View style={styles.center}>
                <ActivityIndicator size="small" color="#007AFF" style={{ marginTop: 16 }} />
              </View>
            ) : supplierInvoices.length > 0 ? (
              <View style={styles.supplierInvoicesList}>
                <Text style={styles.supplierInvoicesTitle}>
                  Scheduled Supplier Invoices ({supplierInvoices.filter(si => si.status === 'scheduled').length}):
                </Text>
                {supplierInvoices
                  .filter(si => si.status === 'scheduled' || si.status === 'unpaid')
                  .map((supplierInvoice) => (
                    <TouchableOpacity
                      key={supplierInvoice.id}
                      style={styles.supplierInvoiceItem}
                      onPress={() => navigation.navigate('SupplierInvoiceDetail', { invoiceId: supplierInvoice.id })}
                    >
                      <View style={styles.supplierInvoiceHeader}>
                        <Text style={styles.supplierInvoiceNumber}>
                          {supplierInvoice.invoiceNumber}
                        </Text>
                        <View style={[
                          styles.supplierInvoiceStatusBadge,
                          { backgroundColor: supplierInvoice.status === 'scheduled' ? '#007AFF' : '#FF9500' }
                        ]}>
                          <Text style={styles.supplierInvoiceStatusText}>
                            {supplierInvoice.status === 'scheduled' ? 'Scheduled' : 'Unpaid'}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.supplierInvoiceSupplier}>
                        {supplierInvoice.supplier?.name || 'Unknown Supplier'}
                      </Text>
                      <Text style={styles.supplierInvoiceAmount}>
                        ${supplierInvoice.amount.toFixed(2)}
                      </Text>
                      {supplierInvoice.po && (
                        <Text style={styles.supplierInvoicePO}>
                          PO: {supplierInvoice.po.poNumber}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                {supplierInvoices.filter(si => si.status === 'paid').length > 0 && (
                  <View style={styles.paidSupplierInvoices}>
                    <Text style={styles.paidSupplierInvoicesTitle}>
                      Paid Supplier Invoices ({supplierInvoices.filter(si => si.status === 'paid').length}):
                    </Text>
                    {supplierInvoices
                      .filter(si => si.status === 'paid')
                      .map((supplierInvoice) => (
                        <TouchableOpacity
                          key={supplierInvoice.id}
                          style={styles.supplierInvoiceItem}
                          onPress={() => navigation.navigate('SupplierInvoiceDetail', { invoiceId: supplierInvoice.id })}
                        >
                          <View style={styles.supplierInvoiceHeader}>
                            <Text style={styles.supplierInvoiceNumber}>
                              {supplierInvoice.invoiceNumber}
                            </Text>
                            <View style={[styles.supplierInvoiceStatusBadge, { backgroundColor: '#34C759' }]}>
                              <Text style={styles.supplierInvoiceStatusText}>Paid</Text>
                            </View>
                          </View>
                          <Text style={styles.supplierInvoiceSupplier}>
                            {supplierInvoice.supplier?.name || 'Unknown Supplier'}
                          </Text>
                          <Text style={styles.supplierInvoiceAmount}>
                            ${supplierInvoice.amount.toFixed(2)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>
                )}
              </View>
            ) : (
              <Text style={styles.noSupplierInvoicesText}>
                No supplier invoices found for this job.
              </Text>
            )}
          </View>
        </View>
      )}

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

        {canSend && (
          <TouchableOpacity
            style={[styles.actionButton, styles.sendButton]}
            onPress={handleSend}
            disabled={actionLoading || creatingEmail}
          >
            {actionLoading || creatingEmail ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Send Invoice</Text>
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

      {/* Email Preview Modal */}
      <Modal
        visible={emailModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEmailModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Email Preview</Text>
            <TouchableOpacity
              onPress={() => setEmailModalVisible(false)}
              style={styles.modalCloseButton}
            >
              <Text style={styles.modalCloseText}>✕</Text>
            </TouchableOpacity>
          </View>

          {emailDraft ? (
            <ScrollView style={styles.modalContent}>
              <View style={styles.emailSection}>
                <View style={styles.emailSectionHeader}>
                  <Text style={styles.emailLabel}>To:</Text>
                  {!editingEmail && (
                    <TouchableOpacity
                      onPress={() => setEditingEmail(true)}
                      style={styles.editButton}
                    >
                      <Text style={styles.editButtonText}>✏️ Edit</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {editingEmail ? (
                  <TextInput
                    style={styles.emailInput}
                    value={emailTo}
                    onChangeText={setEmailTo}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholder="Recipient email"
                  />
                ) : (
                  <Text style={styles.emailValue}>{emailDraft.to}</Text>
                )}
              </View>

              <View style={styles.emailSection}>
                <Text style={styles.emailLabel}>From:</Text>
                <Text style={styles.emailValue}>{emailDraft.fromName || emailDraft.from}</Text>
              </View>

              <View style={styles.emailSection}>
                <Text style={styles.emailLabel}>Subject:</Text>
                {editingEmail ? (
                  <TextInput
                    style={styles.emailInput}
                    value={emailSubject}
                    onChangeText={setEmailSubject}
                    placeholder="Email subject"
                  />
                ) : (
                  <Text style={styles.emailValue}>{emailDraft.subject}</Text>
                )}
              </View>

              <View style={styles.emailSection}>
                <Text style={styles.emailLabel}>Body:</Text>
                {editingEmail ? (
                  <TextInput
                    style={[styles.emailInput, styles.emailBodyInput]}
                    value={emailBody}
                    onChangeText={setEmailBody}
                    multiline
                    numberOfLines={10}
                    placeholder="Email body"
                    textAlignVertical="top"
                  />
                ) : (
                  <Text style={styles.emailBodyText} selectable>
                    {emailDraft.bodyText || emailDraft.bodyHtml?.replace(/<[^>]*>/g, '') || 'No body content'}
                  </Text>
                )}
              </View>

              {emailDraft.requiresApproval && !isAdmin && (
                <View style={styles.warningBox}>
                  <Text style={styles.warningText}>
                    ⚠️ This email requires admin approval before sending.
                  </Text>
                </View>
              )}

              {editingEmail && (
                <View style={styles.emailSection}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.modalSaveButton]}
                    onPress={handleUpdateEmailDraft}
                    disabled={actionLoading}
                  >
                    {actionLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.modalSaveButtonText}>Save Changes</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.modalCancelEditButton]}
                    onPress={() => {
                      setEditingEmail(false);
                      setEmailTo(emailDraft.to);
                      setEmailSubject(emailDraft.subject);
                      setEmailBody(emailDraft.bodyText || emailDraft.bodyHtml || '');
                    }}
                    disabled={actionLoading}
                  >
                    <Text style={styles.modalCancelEditButtonText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          ) : (
            <View style={styles.modalContent}>
              <ActivityIndicator size="large" color="#007AFF" />
              <Text style={styles.loadingText}>Creating email draft...</Text>
            </View>
          )}

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.modalButton, styles.modalCancelButton]}
              onPress={() => setEmailModalVisible(false)}
            >
              <Text style={styles.modalCancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, styles.modalSendButton]}
              onPress={handleSendEmail}
              disabled={!emailDraft || actionLoading || creatingEmail}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.modalSendButtonText}>Send Email</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <EmailTemplateSelector
        visible={templateSelectorVisible}
        templateType="invoice"
        onSelectTemplate={handleTemplateSelect}
        onClose={() => setTemplateSelectorVisible(false)}
      />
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
  sendButton: {
    backgroundColor: '#34C759',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  modalCloseButton: {
    padding: 5,
  },
  modalCloseText: {
    fontSize: 24,
    color: '#666',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  emailSection: {
    marginBottom: 20,
  },
  emailSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  emailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  emailValue: {
    fontSize: 16,
    color: '#333',
    marginBottom: 12,
  },
  emailInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fff',
    marginTop: 4,
  },
  emailBodyInput: {
    minHeight: 150,
    textAlignVertical: 'top',
  },
  emailBodyContainer: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  emailBodyText: {
    fontSize: 16,
    color: '#333',
    lineHeight: 24,
  },
  warningBox: {
    backgroundColor: '#FFF3CD',
    padding: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  warningText: {
    fontSize: 14,
    color: '#856404',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelButton: {
    backgroundColor: '#f0f0f0',
  },
  modalCancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  modalSendButton: {
    backgroundColor: '#34C759',
  },
  modalSendButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalSaveButton: {
    backgroundColor: '#007AFF',
    marginBottom: 8,
  },
  modalSaveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalCancelEditButton: {
    backgroundColor: '#f0f0f0',
  },
  modalCancelEditButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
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
  paymentFlowInfo: {
    backgroundColor: '#E8F5E9',
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  paymentFlowText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2E7D32',
    marginBottom: 8,
  },
  paymentFlowSubtext: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  supplierInvoicesList: {
    marginTop: 12,
  },
  supplierInvoicesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  supplierInvoiceItem: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  supplierInvoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  supplierInvoiceNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  supplierInvoiceStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  supplierInvoiceStatusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  supplierInvoiceSupplier: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  supplierInvoiceAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
    marginTop: 4,
  },
  supplierInvoicePO: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  paidSupplierInvoices: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  paidSupplierInvoicesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 12,
  },
  noSupplierInvoicesText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    marginTop: 16,
    fontStyle: 'italic',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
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


