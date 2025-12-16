/**
 * Approvals Screen (Admin Only)
 * Shows pending approvals for quotes, invoices, and emails
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { useAuth } from '../context/AuthContext';
import { quoteService } from '../services/quoteService';
import { invoiceService } from '../services/invoiceService';
import { emailService, Email } from '../services/emailService';
import { Quote, Invoice } from '../types';

export default function ApprovalsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { isAdmin, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingQuotes, setPendingQuotes] = useState<Quote[]>([]);
  const [pendingInvoices, setPendingInvoices] = useState<Invoice[]>([]);
  const [pendingEmails, setPendingEmails] = useState<Email[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert('Access Denied', 'This screen is only available to administrators');
      return;
    }
    loadPendingApprovals();
  }, [isAdmin]);

  const loadPendingApprovals = useCallback(async () => {
    if (!isAdmin) return;
    
    try {
      setLoading(true);
      const [quotes, invoices, emails] = await Promise.all([
        quoteService.getQuotes({ status: 'pending_approval' }),
        invoiceService.getInvoices({ status: 'draft' }),
        emailService.getEmails({ status: 'pending_approval' }),
      ]);
      
      // Normalize amounts to ensure they're numbers (handle Prisma Decimal types)
      const normalizedQuotes = (quotes || []).map(q => ({
        ...q,
        total: Number(q.total) || 0,
      }));
      const normalizedInvoices = (invoices || []).map(inv => ({
        ...inv,
        total: Number(inv.total) || 0,
      }));
      
      setPendingQuotes(normalizedQuotes);
      setPendingInvoices(normalizedInvoices);
      setPendingEmails(emails || []);
    } catch (error: any) {
      console.error('Error loading pending approvals:', error);
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load pending approvals');
      setPendingQuotes([]);
      setPendingInvoices([]);
      setPendingEmails([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAdmin]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadPendingApprovals();
  }, [loadPendingApprovals]);

  const handleApproveQuote = async (quoteId: string) => {
    try {
      await quoteService.approveQuote(quoteId);
      await loadPendingApprovals();
      Alert.alert('Success', 'Quote approved');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to approve quote');
    }
  };

  const handleApproveInvoice = async (invoiceId: string) => {
    try {
      await invoiceService.approveInvoice(invoiceId);
      await loadPendingApprovals();
      Alert.alert('Success', 'Invoice approved');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to approve invoice');
    }
  };

  const handleApproveEmail = async (emailId: string) => {
    if (!user?.id) {
      Alert.alert('Error', 'User ID not found');
      return;
    }

    setActionLoading(emailId);
    try {
      await emailService.approveEmail(emailId, user.id);
      await loadPendingApprovals();
      Alert.alert('Success', 'Email approved');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to approve email');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectEmail = async (emailId: string) => {
    Alert.alert(
      'Reject Email',
      'Are you sure you want to reject this email? You can edit it later from the related quote/invoice.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(emailId);
            try {
              // Mark email subject to indicate rejection
              const email = await emailService.getEmail(emailId);
              await emailService.updateEmail(emailId, {
                subject: `[REJECTED] ${email.subject}`,
              });
              await loadPendingApprovals();
              Alert.alert('Success', 'Email marked as rejected');
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to reject email');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Access Denied</Text>
        <Text style={styles.errorSubtext}>This screen is only available to administrators</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  const totalPending = pendingQuotes.length + pendingInvoices.length + pendingEmails.length;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Pending Approvals</Text>
        <Text style={styles.headerSubtitle}>{totalPending} items require your approval</Text>
      </View>

      {pendingQuotes.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quotes ({pendingQuotes.length})</Text>
          {pendingQuotes.map((quote) => (
            <TouchableOpacity
              key={quote.id}
              style={styles.approvalItem}
              onPress={() => navigation.navigate('QuoteDetail', { quoteId: quote.id })}
            >
              <View style={styles.approvalItemHeader}>
                <View>
                  <Text style={styles.approvalItemTitle}>{quote.quoteNumber}</Text>
                  <Text style={styles.approvalItemSubtitle}>
                    {quote.job?.customer?.name || 'Unknown Customer'}
                  </Text>
                </View>
                <Text style={styles.approvalAmount}>${(Number(quote.total) || 0).toFixed(2)}</Text>
              </View>
              <View style={styles.approvalActions}>
                <TouchableOpacity
                  style={styles.approveButton}
                  onPress={() => handleApproveQuote(quote.id)}
                >
                  <Text style={styles.approveButtonText}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.viewButton}
                  onPress={() => navigation.navigate('QuoteDetail', { quoteId: quote.id })}
                >
                  <Text style={styles.viewButtonText}>View</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {pendingInvoices.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Invoices ({pendingInvoices.length})</Text>
          {pendingInvoices.map((invoice) => (
            <TouchableOpacity
              key={invoice.id}
              style={styles.approvalItem}
              onPress={() => navigation.navigate('InvoiceDetail', { invoiceId: invoice.id })}
            >
              <View style={styles.approvalItemHeader}>
                <View>
                  <Text style={styles.approvalItemTitle}>{invoice.invoiceNumber}</Text>
                  <Text style={styles.approvalItemSubtitle}>
                    {invoice.job?.customer?.name || 'Unknown Customer'}
                  </Text>
                </View>
                <Text style={styles.approvalAmount}>${(Number(invoice.total) || 0).toFixed(2)}</Text>
              </View>
              <View style={styles.approvalActions}>
                <TouchableOpacity
                  style={styles.approveButton}
                  onPress={() => handleApproveInvoice(invoice.id)}
                >
                  <Text style={styles.approveButtonText}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.viewButton}
                  onPress={() => navigation.navigate('InvoiceDetail', { invoiceId: invoice.id })}
                >
                  <Text style={styles.viewButtonText}>View</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {pendingEmails.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Email Drafts ({pendingEmails.length})</Text>
          {pendingEmails.map((email) => (
            <View key={email.id} style={styles.approvalItem}>
              <View style={styles.approvalItemHeader}>
                <View style={styles.emailInfo}>
                  <Text style={styles.approvalItemTitle} numberOfLines={1}>
                    {email.subject}
                  </Text>
                  <Text style={styles.approvalItemSubtitle} numberOfLines={1}>
                    To: {email.toName || email.to}
                  </Text>
                  {email.bodyText && (
                    <Text style={styles.emailPreview} numberOfLines={2}>
                      {email.bodyText.replace(/\n/g, ' ').substring(0, 100)}...
                    </Text>
                  )}
                  <View style={styles.emailMeta}>
                    {email.relatedQuoteId && (
                      <TouchableOpacity
                        onPress={() => navigation.navigate('QuoteDetail', { quoteId: email.relatedQuoteId! })}
                      >
                        <Text style={styles.emailLink}>📄 View Quote</Text>
                      </TouchableOpacity>
                    )}
                    {email.relatedInvoiceId && (
                      <TouchableOpacity
                        onPress={() => navigation.navigate('InvoiceDetail', { invoiceId: email.relatedInvoiceId! })}
                      >
                        <Text style={styles.emailLink}>📄 View Invoice</Text>
                      </TouchableOpacity>
                    )}
                    {email.relatedJobId && (
                      <TouchableOpacity
                        onPress={() => navigation.navigate('JobDetail', { jobId: email.relatedJobId! })}
                      >
                        <Text style={styles.emailLink}>📄 View Job</Text>
                      </TouchableOpacity>
                    )}
                    <Text style={styles.emailDate}>
                      {new Date(email.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                </View>
              </View>
              <View style={styles.approvalActions}>
                <TouchableOpacity
                  style={[styles.approveButton, actionLoading === email.id && styles.buttonDisabled]}
                  onPress={() => handleApproveEmail(email.id)}
                  disabled={!!actionLoading}
                >
                  {actionLoading === email.id ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.approveButtonText}>Approve</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.rejectButton, actionLoading === email.id && styles.buttonDisabled]}
                  onPress={() => handleRejectEmail(email.id)}
                  disabled={!!actionLoading}
                >
                  <Text style={styles.rejectButtonText}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.viewButton}
                  onPress={() => {
                    // Navigate to related item or show email preview
                    if (email.relatedQuoteId) {
                      navigation.navigate('QuoteDetail', { quoteId: email.relatedQuoteId });
                    } else if (email.relatedInvoiceId) {
                      navigation.navigate('InvoiceDetail', { invoiceId: email.relatedInvoiceId });
                    } else if (email.relatedJobId) {
                      navigation.navigate('JobDetail', { jobId: email.relatedJobId });
                    }
                  }}
                >
                  <Text style={styles.viewButtonText}>View</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {totalPending === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>🎉 No pending approvals</Text>
          <Text style={styles.emptySubtext}>All items have been reviewed</Text>
        </View>
      )}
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
  section: {
    backgroundColor: '#fff',
    marginTop: 12,
    padding: 20,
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
  approvalItem: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  approvalItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  approvalItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  approvalItemSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  approvalAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  approvalActions: {
    flexDirection: 'row',
    gap: 8,
  },
  approveButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  approveButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  viewButton: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  viewButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FF3B30',
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    color: '#666',
  },
  emailInfo: {
    flex: 1,
  },
  emailPreview: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
    fontStyle: 'italic',
  },
  emailMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 12,
    alignItems: 'center',
  },
  emailLink: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '500',
  },
  emailDate: {
    fontSize: 12,
    color: '#999',
  },
  rejectButton: {
    flex: 1,
    backgroundColor: '#FF3B30',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  rejectButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});


