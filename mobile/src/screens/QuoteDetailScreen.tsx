/**
 * Quote Detail Screen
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
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { quoteService } from '../services/quoteService';
import { Quote } from '../types';
import { useAuth } from '../context/AuthContext';

export default function QuoteDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { quoteId } = route.params as { quoteId: string };
  const { isAdmin } = useAuth();

  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadQuote();
  }, [quoteId]);

  const loadQuote = async () => {
    try {
      const data = await quoteService.getQuote(quoteId);
      setQuote(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load quote');
      navigation.goBack();
    } finally {
      setLoading(false);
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
    setActionLoading(true);
    try {
      await quoteService.sendQuote(quoteId);
      await loadQuote();
      Alert.alert('Success', 'Quote sent');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to send quote');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAccept = async () => {
    setActionLoading(true);
    try {
      await quoteService.acceptQuote(quoteId);
      await loadQuote();
      Alert.alert('Success', 'Quote accepted');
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

  const canApprove = isAdmin && (quote.status === 'draft' || quote.status === 'pending_approval');
  const canSend = quote.status === 'approved';
  const canAccept = quote.status === 'sent';
  const canReject = quote.status === 'sent';

  return (
    <ScrollView style={styles.container}>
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
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Subtotal:</Text>
          <Text style={styles.infoValue}>${quote.subtotal.toFixed(2)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Total:</Text>
          <Text style={[styles.infoValue, styles.totalAmount]}>${quote.total.toFixed(2)}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dates</Text>
        <Text style={styles.text}>Created: {new Date(quote.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(quote.updatedAt).toLocaleString()}</Text>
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
              <Text style={styles.actionButtonText}>Approve Quote</Text>
            )}
          </TouchableOpacity>
        )}

        {canSend && (
          <TouchableOpacity
            style={[styles.actionButton, styles.sendButton]}
            onPress={handleSend}
            disabled={actionLoading}
          >
            {actionLoading ? (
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
});


