/**
 * Compliance Item Detail Screen
 * View compliance item details, reminders, and documents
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
  Linking,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { complianceService, ComplianceItem } from '../services/complianceService';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '../context/AuthContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface Attachment {
  id: string;
  url: string;
  filename: string;
  mimeType?: string;
  uploadedAt?: string;
}

export default function ComplianceItemDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { itemId } = route.params as { itemId: string };
  const { isAdmin } = useAuth();

  const [item, setItem] = useState<ComplianceItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadComplianceItem();
  }, [itemId]);

  const loadComplianceItem = async () => {
    try {
      setLoading(true);
      const data = await complianceService.getComplianceItem(itemId);
      setItem(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load compliance item');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Compliance Item',
      'Are you sure you want to delete this compliance item? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await complianceService.deleteComplianceItem(itemId);
              Alert.alert('Success', 'Compliance item deleted successfully', [
                { text: 'OK', onPress: () => navigation.goBack() },
              ]);
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to delete compliance item');
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const handleOpenAttachment = async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch (error) {
      Alert.alert('Error', 'Failed to open attachment');
    }
  };

  const handleRemoveAttachment = (attachmentId: string) => {
    if (!item) return;

    Alert.alert(
      'Remove Attachment',
      'Are you sure you want to remove this attachment?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const updated = await complianceService.removeAttachment(itemId, attachmentId);
              setItem(updated);
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to remove attachment');
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const calculateDaysUntilExpiry = (): number => {
    if (!item) return 0;
    const expiresOn = new Date(item.expiresOn);
    const now = new Date();
    return Math.ceil((expiresOn.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  };

  const getReminderLevel = (daysUntilExpiry: number): 'critical' | 'warning' | 'info' => {
    if (daysUntilExpiry <= 30) return 'critical';
    if (daysUntilExpiry <= 60) return 'warning';
    return 'info';
  };

  const getReminderColor = (level: string): string => {
    const colors: Record<string, string> = {
      critical: '#FF3B30',
      warning: '#FF9500',
      info: '#007AFF',
    };
    return colors[level] || '#8E8E93';
  };

  const getReminderLabel = (level: string): string => {
    const labels: Record<string, string> = {
      critical: 'CRITICAL',
      warning: 'WARNING',
      info: 'INFO',
    };
    return labels[level] || level;
  };

  const getDaysText = (daysUntilExpiry: number): string => {
    if (daysUntilExpiry < 0) {
      return `Expired ${Math.abs(daysUntilExpiry)} day${Math.abs(daysUntilExpiry) !== 1 ? 's' : ''} ago`;
    } else if (daysUntilExpiry === 0) {
      return 'Expires today';
    } else if (daysUntilExpiry === 1) {
      return 'Expires tomorrow';
    } else {
      return `Expires in ${daysUntilExpiry} days`;
    }
  };

  const parseAttachments = (): Attachment[] => {
    if (!item || !item.attachmentsJson) return [];
    
    try {
      const attachments = Array.isArray(item.attachmentsJson)
        ? item.attachmentsJson
        : JSON.parse(item.attachmentsJson as string);
      return attachments as Attachment[];
    } catch (error) {
      return [];
    }
  };

  const parseReminderDays = (): number[] => {
    if (!item || !item.reminderDaysBefore) return [90, 60, 30];
    
    try {
      const config = item.reminderDaysBefore as any;
      if (Array.isArray(config)) {
        return config;
      } else if (config.daysBefore && Array.isArray(config.daysBefore)) {
        return config.daysBefore;
      }
      return [90, 60, 30];
    } catch (error) {
      return [90, 60, 30];
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!item) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Compliance item not found</Text>
      </View>
    );
  }

  const daysUntilExpiry = calculateDaysUntilExpiry();
  const reminderLevel = getReminderLevel(daysUntilExpiry);
  const isExpired = daysUntilExpiry < 0;
  const attachments = parseAttachments();
  const reminderDays = parseReminderDays();

  return (
    <ScrollView style={styles.container}>
      {/* Header with Status */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerInfo}>
            <Text style={styles.entityName}>{item.entityName}</Text>
            <Text style={styles.typeText}>{item.type}</Text>
          </View>
          <View style={[
            styles.reminderBadge,
            { backgroundColor: getReminderColor(reminderLevel) }
          ]}>
            <Text style={styles.reminderBadgeText}>
              {getReminderLabel(reminderLevel)}
            </Text>
          </View>
        </View>
        {isExpired && (
          <View style={styles.expiredBadge}>
            <Text style={styles.expiredBadgeText}>EXPIRED</Text>
          </View>
        )}
      </View>

      {/* Reminder Information */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Expiration</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Expires On:</Text>
          <Text style={[styles.infoValue, isExpired && styles.expiredText]}>
            {formatDate(item.expiresOn)}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Status:</Text>
          <Text style={[styles.infoValue, isExpired && styles.expiredText]}>
            {getDaysText(daysUntilExpiry)}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Reminder Days:</Text>
          <Text style={styles.infoValue}>
            {reminderDays.sort((a, b) => b - a).join(', ')} days before
          </Text>
        </View>
      </View>

      {/* Details */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Details</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Identifier:</Text>
          <Text style={styles.infoValue}>{item.identifier}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Type:</Text>
          <Text style={styles.infoValue}>{item.type}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Entity:</Text>
          <Text style={styles.infoValue}>{item.entityName}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Created:</Text>
          <Text style={styles.infoValue}>{formatDate(item.createdAt)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Last Updated:</Text>
          <Text style={styles.infoValue}>{formatDate(item.updatedAt)}</Text>
        </View>
      </View>

      {/* Notes */}
      {item.notes && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <Text style={styles.notesText}>{item.notes}</Text>
        </View>
      )}

      {/* Attachments */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Attachments ({attachments.length})
        </Text>
        {attachments.length === 0 ? (
          <Text style={styles.emptyText}>No attachments</Text>
        ) : (
          attachments.map((attachment) => (
            <View key={attachment.id} style={styles.attachmentItem}>
              <TouchableOpacity
                style={styles.attachmentContent}
                onPress={() => handleOpenAttachment(attachment.url)}
              >
                <View style={styles.attachmentInfo}>
                  <Text style={styles.attachmentFilename} numberOfLines={1}>
                    {attachment.filename}
                  </Text>
                  {attachment.mimeType && (
                    <Text style={styles.attachmentMimeType}>{attachment.mimeType}</Text>
                  )}
                  {attachment.uploadedAt && (
                    <Text style={styles.attachmentDate}>
                      Uploaded: {formatDate(attachment.uploadedAt)}
                    </Text>
                  )}
                </View>
                <Text style={styles.attachmentOpen}>Open →</Text>
              </TouchableOpacity>
              {isAdmin && (
                <TouchableOpacity
                  style={styles.removeAttachmentButton}
                  onPress={() => handleRemoveAttachment(attachment.id)}
                >
                  <Text style={styles.removeAttachmentText}>Remove</Text>
                </TouchableOpacity>
              )}
            </View>
          ))
        )}
      </View>

      {/* Actions */}
      {isAdmin && (
        <View style={styles.actionsSection}>
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={handleDelete}
            disabled={deleting}
          >
            {deleting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.deleteButtonText}>Delete Compliance Item</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.bottomSpacer} />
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
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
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
  headerInfo: {
    flex: 1,
    marginRight: 12,
  },
  entityName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  typeText: {
    fontSize: 16,
    color: '#666',
    textTransform: 'capitalize',
  },
  reminderBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  reminderBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  expiredBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FF3B30',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  expiredBadgeText: {
    color: '#fff',
    fontSize: 12,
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
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  infoLabel: {
    fontSize: 14,
    color: '#666',
    width: 120,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  expiredText: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  notesText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  attachmentItem: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  attachmentContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f9f9f9',
  },
  attachmentInfo: {
    flex: 1,
    marginRight: 12,
  },
  attachmentFilename: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  attachmentMimeType: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  attachmentDate: {
    fontSize: 12,
    color: '#999',
  },
  attachmentOpen: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  removeAttachmentButton: {
    padding: 8,
    backgroundColor: '#FF3B30',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  removeAttachmentText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  actionsSection: {
    padding: 20,
    marginTop: 12,
  },
  deleteButton: {
    backgroundColor: '#FF3B30',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  bottomSpacer: {
    height: 20,
  },
});
