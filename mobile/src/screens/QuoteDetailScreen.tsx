/**
 * Quote Detail Screen
 * Enhanced with editing, line items, and document viewing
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
  TextInput,
  Linking,
  Switch,
  RefreshControl,
  Modal,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { quoteService } from '../services/quoteService';
import { emailService, Email } from '../services/emailService';
import { Quote } from '../types';
import { useAuth } from '../context/AuthContext';
import { checkQuoteBillingEmail, checkJobBillingEmail } from '../utils/billingValidation';
import * as WebBrowser from 'expo-web-browser';
import EmailTemplateSelector, { EmailTemplate } from '../components/EmailTemplateSelector';

export default function QuoteDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { quoteId } = route.params as { quoteId: string };
  const { isAdmin, user } = useAuth();

  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState('');
  const [showLineItems, setShowLineItems] = useState(false);
  const [emailModalVisible, setEmailModalVisible] = useState(false);
  const [emailDraft, setEmailDraft] = useState<Email | null>(null);
  const [creatingEmail, setCreatingEmail] = useState(false);
  const [emailDrafts, setEmailDrafts] = useState<Email[]>([]);
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const [templateSelectorVisible, setTemplateSelectorVisible] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  useEffect(() => {
    loadQuote();
    loadEmailDrafts();
  }, [quoteId]);

  const loadEmailDrafts = async () => {
    try {
      const drafts = await emailService.getEmails({ relatedQuoteId: quoteId });
      setEmailDrafts(drafts);
    } catch (error) {
      // Silently fail - drafts are optional
      console.error('Failed to load email drafts:', error);
    }
  };

  const loadQuote = async () => {
    try {
      const data = await quoteService.getQuote(quoteId);
      setQuote(data);
      setNotes(data.notes || '');
      setShowLineItems(data.showLineItems || false);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load quote');
      if (!quote) {
        navigation.goBack();
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadQuote();
  };

  const handleSave = async () => {
    if (!quote || quote.status !== 'draft') return;

    setActionLoading(true);
    try {
      const updated = await quoteService.updateQuote(quoteId, {
        notes,
        showLineItems,
      });
      setQuote(updated);
      setEditing(false);
      Alert.alert('Success', 'Quote updated');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to update quote');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!isAdmin) {
      Alert.alert('Access Denied', 'Only administrators can approve quotes');
      return;
    }

    setActionLoading(true);
    try {
      await quoteService.approveQuote(quoteId);
      await loadQuote();
      Alert.alert('Success', 'Quote approved');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to approve quote');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSend = async () => {
    if (!quote) return;

    // Check if billing email exists
    const billingEmail = quote.billingProfile?.billingEmail || quote.job?.customer?.primaryEmail;
    if (!billingEmail) {
      Alert.alert(
        'Missing Email',
        'Billing email is required to send the quote. Please add a billing email to the customer or billing profile.',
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
    if (!quote) return;
    setCreatingEmail(true);
    try {
      const draft = await emailService.createQuoteEmailDraft(quoteId, {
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
        // Also update quote status to 'sent'
        await quoteService.sendQuote(quoteId);
        await loadQuote();
        await loadEmailDrafts();
        setEmailModalVisible(false);
        setEmailDraft(null);
        Alert.alert('Success', 'Quote email sent successfully');
      } else {
        Alert.alert('Error', result.error || 'Failed to send email');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to send email');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAccept = async () => {
    setActionLoading(true);
    try {
      await quoteService.acceptQuote(quoteId);
      await loadQuote();
      Alert.alert(
        'Success',
        'Quote accepted',
        [
          {
            text: 'Create Invoice',
            onPress: async () => {
              // Check billing email first
              const billingCheck = checkQuoteBillingEmail(quote);
              if (!billingCheck.hasEmail) {
                // Fallback to checking job billing email
                if (quote.job) {
                  const jobBillingCheck = await checkJobBillingEmail(quote.job);
                  if (!jobBillingCheck.hasEmail) {
                    Alert.alert(
                      'Billing Email Required',
                      jobBillingCheck.message || billingCheck.message || 'A billing email is required to generate invoices. Please add a billing email to the customer\'s billing profile.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Go to Billing Profiles',
                          onPress: () => {
                            if (quote.job?.customerId) {
                              navigation.navigate('BillingProfiles', { customerId: quote.job.customerId });
                            }
                          },
                        },
                      ]
                    );
                    return;
                  }
                } else {
                  Alert.alert(
                    'Billing Email Required',
                    billingCheck.message || 'A billing email is required to generate invoices. Please add a billing email to the customer\'s billing profile.',
                    [{ text: 'OK' }]
                  );
                  return;
                }
              }

              try {
                const { invoiceService } = await import('../services/invoiceService');
                const invoice = await invoiceService.generateInvoice(quote.jobId, {
                  useQuote: true,
                  quoteId: quoteId,
                });
                Alert.alert('Success', 'Invoice generated from quote', [
                  {
                    text: 'OK',
                    onPress: () => navigation.navigate('InvoiceDetail', { invoiceId: invoice.id }),
                  },
                ]);
              } catch (error: any) {
                Alert.alert('Error', error.response?.data?.error?.message || 'Failed to generate invoice');
              }
            },
          },
          { text: 'OK' },
        ]
      );
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to accept quote');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    Alert.alert(
      'Reject Quote',
      'Are you sure you want to reject this quote?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await quoteService.rejectQuote(quoteId);
              await loadQuote();
              Alert.alert('Success', 'Quote rejected');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to reject quote');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleViewDocument = async (format: 'html' | 'pdf' = 'pdf') => {
    setActionLoading(true);
    try {
      const documentUrl = await quoteService.getQuoteDocument(quoteId, format);
      // Navigate to in-app PDF viewer
      navigation.navigate('PDFViewer', {
        url: documentUrl,
        title: `Quote ${quote?.quoteNumber || quoteId}`,
      });
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load document');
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

  if (!quote) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Quote not found</Text>
      </View>
    );
  }

  const canEdit = quote.status === 'draft';
  const canApprove = isAdmin && (quote.status === 'draft' || quote.status === 'pending_approval');
  const canSend = quote.status === 'approved';
  const canAccept = quote.status === 'sent';
  const canReject = quote.status === 'sent';

  const lineItems = quote.lineItemsJson 
    ? (Array.isArray(quote.lineItemsJson) ? quote.lineItemsJson : JSON.parse(quote.lineItemsJson as string))
    : [];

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
            <Text style={styles.quoteNumber}>{quote.quoteNumber}</Text>
            <Text style={styles.customerName}>{quote.job?.customer?.name || 'Unknown Customer'}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(quote.status) }]}>
            <Text style={styles.statusText}>{getStatusLabel(quote.status)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quote Information</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Job:</Text>
          <Text style={styles.infoValue}>{quote.job?.jobNumber || 'N/A'}</Text>
        </View>
        {quote.subtotal !== undefined && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Subtotal:</Text>
            <Text style={styles.infoValue}>${(quote.subtotal || 0).toFixed(2)}</Text>
          </View>
        )}
        {quote.tax && quote.tax > 0 && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Tax:</Text>
            <Text style={styles.infoValue}>${(quote.tax || 0).toFixed(2)}</Text>
          </View>
        )}
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Total:</Text>
          <Text style={[styles.infoValue, styles.totalAmount]}>${(quote.total || 0).toFixed(2)}</Text>
        </View>
        {quote.serviceFee && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Service Fee:</Text>
            <Text style={styles.infoValue}>${(quote.serviceFee || 0).toFixed(2)}</Text>
          </View>
        )}
        {quote.laborTotal && quote.laborTotal > 0 && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Labor:</Text>
            <Text style={styles.infoValue}>${(quote.laborTotal || 0).toFixed(2)}</Text>
          </View>
        )}
        {quote.materialMarkup && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Material Markup:</Text>
            <Text style={styles.infoValue}>{quote.materialMarkup}%</Text>
          </View>
        )}
      </View>

      {lineItems.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Line Items</Text>
          {lineItems.map((item: any, index: number) => (
            <View key={index} style={styles.lineItem}>
              <View style={styles.lineItemHeader}>
                <Text style={styles.lineItemDescription}>{item.description}</Text>
                <Text style={styles.lineItemTotal}>${(item.total || 0).toFixed(2)}</Text>
              </View>
              <Text style={styles.lineItemDetails}>
                {item.quantity} {item.unit} @ ${(item.unitPrice || 0).toFixed(2)}/{item.unit}
              </Text>
              {item.notes && (
                <Text style={styles.lineItemNotes}>{item.notes}</Text>
              )}
            </View>
          ))}
        </View>
      )}

      {canEdit && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Edit Quote</Text>
            {!editing && (
              <TouchableOpacity onPress={() => setEditing(true)}>
                <Text style={styles.editButton}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {editing ? (
            <>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Show Line Items to Customer</Text>
                <Switch value={showLineItems} onValueChange={setShowLineItems} />
              </View>
              <Text style={styles.label}>Notes:</Text>
              <TextInput
                style={styles.textInput}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={4}
                placeholder="Add notes..."
              />
              <View style={styles.editActions}>
                <TouchableOpacity
                  style={[styles.button, styles.cancelButton]}
                  onPress={() => {
                    setEditing(false);
                    setNotes(quote.notes || '');
                    setShowLineItems(quote.showLineItems || false);
                  }}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.button, styles.saveButton]}
                  onPress={handleSave}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.saveButtonText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Show Line Items to Customer</Text>
                <Text style={styles.switchValue}>{showLineItems ? 'Yes' : 'No'}</Text>
              </View>
              {notes ? (
                <Text style={styles.text}>{notes}</Text>
              ) : (
                <Text style={styles.placeholderText}>No notes</Text>
              )}
            </>
          )}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dates</Text>
        <Text style={styles.text}>Created: {new Date(quote.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(quote.updatedAt).toLocaleString()}</Text>
        {quote.expiresAt && (
          <Text style={styles.text}>Expires: {new Date(quote.expiresAt).toLocaleString()}</Text>
        )}
        {quote.approvedAt && (
          <Text style={styles.text}>Approved: {new Date(quote.approvedAt).toLocaleString()}</Text>
        )}
        {quote.sentAt && (
          <Text style={styles.text}>Sent: {new Date(quote.sentAt).toLocaleString()}</Text>
        )}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.documentButton]}
          onPress={() => handleViewDocument('html')}
        >
          <Text style={[styles.actionButtonText, styles.documentButtonText]}>📄 View Document</Text>
        </TouchableOpacity>

        {canApprove && (
          <TouchableOpacity
            style={[styles.actionButton, styles.approveButton]}
            onPress={handleApprove}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Approve Quote</Text>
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
              <Text style={styles.actionButtonText}>Send Quote</Text>
            )}
          </TouchableOpacity>
        )}

        {canAccept && (
          <TouchableOpacity
            style={[styles.actionButton, styles.acceptButton]}
            onPress={handleAccept}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionButtonText}>Accept Quote</Text>
            )}
          </TouchableOpacity>
        )}

        {canReject && (
          <TouchableOpacity
            style={[styles.actionButton, styles.rejectButton]}
            onPress={handleReject}
            disabled={actionLoading}
          >
            <Text style={[styles.actionButtonText, styles.rejectButtonText]}>Reject Quote</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.actionButton, styles.viewJobButton]}
          onPress={() => navigation.navigate('JobDetail', { jobId: quote.jobId })}
        >
          <Text style={[styles.actionButtonText, styles.viewJobButtonText]}>View Job</Text>
        </TouchableOpacity>
      </View>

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
              onPress={() => {
                setEmailModalVisible(false);
                setEditingEmail(false);
              }}
              disabled={actionLoading}
            >
              <Text style={styles.modalCancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            {!editingEmail && (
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
            )}
          </View>
        </View>
      </Modal>

      <EmailTemplateSelector
        visible={templateSelectorVisible}
        templateType="quote"
        onSelectTemplate={handleTemplateSelect}
        onClose={() => setTemplateSelectorVisible(false)}
      />
    </ScrollView>
  );
}

function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    draft: '#8E8E93',
    pending_approval: '#FF9500',
    approved: '#007AFF',
    sent: '#34C759',
    accepted: '#34C759',
    rejected: '#FF3B30',
    expired: '#8E8E93',
  };
  return colors[status] || '#8E8E93';
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Draft',
    pending_approval: 'Pending Approval',
    approved: 'Approved',
    sent: 'Sent',
    accepted: 'Accepted',
    rejected: 'Rejected',
    expired: 'Expired',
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
  quoteNumber: {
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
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
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  lineItemNotes: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    fontStyle: 'italic',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  switchLabel: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  switchValue: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  text: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  placeholderText: {
    fontSize: 16,
    color: '#999',
    fontStyle: 'italic',
  },
  editButton: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  editActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f0f0f0',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#007AFF',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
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
  documentButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  documentButtonText: {
    color: '#007AFF',
  },
  approveButton: {
    backgroundColor: '#007AFF',
  },
  sendButton: {
    backgroundColor: '#34C759',
  },
  acceptButton: {
    backgroundColor: '#34C759',
  },
  rejectButton: {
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
  rejectButtonText: {
    color: '#FF3B30',
  },
  viewJobButtonText: {
    color: '#007AFF',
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
});
