/**
 * Job Detail Screen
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
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { jobService } from '../services/jobService';
import { fileService, JobFile } from '../services/fileService';
import { Job } from '../types';
import { useAuth } from '../context/AuthContext';
import { checkJobBillingEmail } from '../utils/billingValidation';
import VoiceRecording from '../components/VoiceRecording';
import PhotoUploadWithAnalysis from '../components/PhotoUploadWithAnalysis';
import * as WebBrowser from 'expo-web-browser';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';

const STATUS_OPTIONS = [
  { value: 'lead', label: 'Lead', color: '#FF9500' },
  { value: 'estimating', label: 'Estimating', color: '#007AFF' },
  { value: 'scheduled', label: 'Scheduled', color: '#34C759' },
  { value: 'working', label: 'Working', color: '#5856D6' },
  { value: 'complete', label: 'Complete', color: '#AF52DE' },
  { value: 'invoiced', label: 'Invoiced', color: '#FF2D55' },
  { value: 'paid', label: 'Paid', color: '#34C759' },
  { value: 'cancelled', label: 'Cancelled', color: '#8E8E93' },
];

export default function JobDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { jobId } = route.params as { jobId: string };
  const { isAdmin, isStaff } = useAuth();

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [files, setFiles] = useState<JobFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  useEffect(() => {
    loadJob();
    loadFiles();
  }, [jobId]);

  const loadFiles = async () => {
    setLoadingFiles(true);
    try {
      const jobFiles = await fileService.getJobFiles(jobId);
      setFiles(jobFiles);
    } catch (error: any) {
      console.error('Failed to load files:', error);
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleViewFile = async (file: JobFile) => {
    try {
      const url = fileService.getFileViewUrl(file.id);
      await WebBrowser.openBrowserAsync(url);
    } catch (error: any) {
      Alert.alert('Error', 'Failed to open file');
    }
  };

  const handleDeleteFile = (file: JobFile) => {
    Alert.alert(
      'Delete File',
      `Are you sure you want to delete "${file.originalName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await fileService.deleteFile(file.id);
              await loadFiles();
              Alert.alert('Success', 'File deleted');
            } catch (error: any) {
              Alert.alert('Error', 'Failed to delete file');
            }
          },
        },
      ]
    );
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Please grant camera roll permissions to upload images');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets) {
      await handleUploadFiles(result.assets.map(asset => ({
        uri: asset.uri,
        fileName: asset.fileName || `image_${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      })));
    }
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets) {
        await handleUploadFiles(result.assets.map(asset => ({
          uri: asset.uri,
          fileName: asset.name,
          mimeType: asset.mimeType || 'application/octet-stream',
        })));
      }
    } catch (error) {
      console.error('Error picking document:', error);
    }
  };

  const handleUploadFiles = async (filesToUpload: Array<{ uri: string; fileName: string; mimeType: string }>) => {
    setUploadingFiles(true);
    try {
      for (const file of filesToUpload) {
        await fileService.uploadFile(
          jobId,
          file.uri,
          file.fileName,
          file.mimeType
        );
      }
      await loadFiles();
      Alert.alert('Success', `${filesToUpload.length} file(s) uploaded successfully`);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to upload files');
    } finally {
      setUploadingFiles(false);
    }
  };

  const loadJob = async () => {
    try {
      const data = await jobService.getJob(jobId);
      setJob(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load job');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    setUpdating(true);
    try {
      await jobService.updateJobStatus(jobId, newStatus);
      await loadJob();
      setStatusModalVisible(false);
      Alert.alert('Success', 'Job status updated');
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || 'Failed to update job status'
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Job',
      'Are you sure you want to delete this job? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await jobService.deleteJob(jobId);
              Alert.alert('Success', 'Job deleted');
              navigation.goBack();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to delete job');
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

  if (!job) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Job not found</Text>
      </View>
    );
  }

  const currentStatus = STATUS_OPTIONS.find(s => s.value === job.status);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.jobNumber}>{job.jobNumber || 'New Job'}</Text>
            <Text style={styles.customerName}>{job.customer?.name || 'Unknown Customer'}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: currentStatus?.color || '#8E8E93' }]}>
            <Text style={styles.statusText}>{currentStatus?.label || job.status}</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Job Site</Text>
        <Text style={styles.text}>{job.jobSiteAddressLine1}</Text>
        {job.jobSiteAddressLine2 && (
          <Text style={styles.text}>{job.jobSiteAddressLine2}</Text>
        )}
        <Text style={styles.text}>
          {job.city}, {job.state} {job.postalCode}
        </Text>
        {job.country && <Text style={styles.text}>{job.country}</Text>}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Information</Text>
        {job.contactName && <Text style={styles.text}>Name: {job.contactName}</Text>}
        {job.contactPhone && <Text style={styles.text}>Phone: {job.contactPhone}</Text>}
        {job.contactEmail && <Text style={styles.text}>Email: {job.contactEmail}</Text>}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notes</Text>
        {job.notes ? (
          <Text style={styles.text}>{job.notes}</Text>
        ) : (
          <Text style={styles.emptyText}>No notes yet</Text>
        )}
        
        {(isAdmin || isStaff) && (
          <View style={styles.voiceRecordingContainer}>
            <VoiceRecording
              placeholder="Record voice notes for this job..."
              onTranscriptionComplete={async (transcription) => {
                if (transcription.trim()) {
                  try {
                    const updatedNotes = job.notes
                      ? `${job.notes}\n\n[Voice Note - ${new Date().toLocaleString()}]\n${transcription}`
                      : `[Voice Note - ${new Date().toLocaleString()}]\n${transcription}`;
                    
                    await jobService.updateJob(job.id, { notes: updatedNotes });
                    await loadJob();
                    Alert.alert('Success', 'Voice note added to job notes');
                  } catch (error: any) {
                    Alert.alert('Error', error.response?.data?.error?.message || 'Failed to save voice note');
                  }
                }
              }}
            />
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Job Information</Text>
        <Text style={styles.text}>Created: {new Date(job.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(job.updatedAt).toLocaleString()}</Text>
        {job.scheduledFor && (
          <Text style={styles.text}>
            Scheduled: {new Date(job.scheduledFor).toLocaleString()}
          </Text>
        )}
      </View>

        <TouchableOpacity
        style={styles.materialsButton}
        onPress={() => navigation.navigate('JobMaterials', { jobId: job.id })}
      >
        <Text style={styles.materialsButtonText}>
          📦 View Materials ({job.materials?.length || 0})
        </Text>
      </TouchableOpacity>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Files ({files.length})</Text>
          {(isAdmin || isStaff) && (
            <View style={styles.uploadButtons}>
              <TouchableOpacity
                style={[styles.uploadButton, uploadingFiles && styles.uploadButtonDisabled]}
                onPress={handlePickImage}
                disabled={uploadingFiles}
              >
                <Text style={styles.uploadButtonText}>📷 Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.uploadButton, uploadingFiles && styles.uploadButtonDisabled]}
                onPress={handlePickDocument}
                disabled={uploadingFiles}
              >
                <Text style={styles.uploadButtonText}>📄 Document</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {(isAdmin || isStaff) && (
          <View style={styles.aiPhotoSection}>
            <Text style={styles.aiPhotoTitle}>🤖 AI Photo Analysis</Text>
            <Text style={styles.aiPhotoSubtitle}>
              Upload job site photos to automatically detect materials and work scope
            </Text>
            <PhotoUploadWithAnalysis
              onAnalysisComplete={(result) => {
                Alert.alert(
                  'Analysis Complete',
                  `Detected ${result.materials.length} materials and ${result.observations.length} observations. Check the analysis results for details.`
                );
              }}
              onMaterialsDetected={async (materials) => {
                Alert.alert(
                  'Materials Detected',
                  `Would you like to add ${materials.length} detected materials to this job?`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Add Materials',
                      onPress: () => {
                        // Navigate to materials screen or show add materials UI
                        navigation.navigate('JobMaterials', { jobId: job.id });
                      },
                    },
                  ]
                );
              }}
            />
          </View>
        )}
        {uploadingFiles && (
          <View style={styles.uploadingIndicator}>
            <ActivityIndicator size="small" color="#007AFF" />
            <Text style={styles.uploadingText}>Uploading files...</Text>
          </View>
        )}
        {loadingFiles ? (
          <ActivityIndicator size="small" color="#007AFF" style={styles.filesLoading} />
        ) : files.length === 0 ? (
          <Text style={styles.noFiles}>No files uploaded yet</Text>
        ) : (
          files.map((file) => (
            <View key={file.id} style={styles.fileItem}>
              <View style={styles.fileInfo}>
                <Text style={styles.fileName}>{file.originalName}</Text>
                <Text style={styles.fileMeta}>
                  {(file.fileSize / 1024).toFixed(1)} KB • {new Date(file.createdAt).toLocaleDateString()}
                  {file.uploadedBy === 'customer' && ' • Uploaded by customer'}
                </Text>
              </View>
              <View style={styles.fileActions}>
                <TouchableOpacity
                  style={styles.fileActionButton}
                  onPress={() => handleViewFile(file)}
                >
                  <Text style={styles.fileActionText}>View</Text>
                </TouchableOpacity>
                {(isAdmin || isStaff) && (
                  <TouchableOpacity
                    style={[styles.fileActionButton, styles.deleteFileButton]}
                    onPress={() => handleDeleteFile(file)}
                  >
                    <Text style={[styles.fileActionText, styles.deleteFileText]}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}
      </View>

      {job.scheduledFor ? (
        <View style={styles.scheduleSection}>
          <Text style={styles.scheduleTitle}>📅 Scheduled</Text>
          <Text style={styles.scheduleText}>
            {new Date(job.scheduledFor).toLocaleString()}
          </Text>
          {job.scheduledDuration && (
            <Text style={styles.scheduleText}>
              Duration: {Math.floor(job.scheduledDuration / 60)}h {job.scheduledDuration % 60}m
            </Text>
          )}
          <TouchableOpacity
            style={[styles.actionButton, styles.unscheduleButton]}
            onPress={async () => {
              Alert.alert(
                'Unschedule Job',
                'Are you sure you want to unschedule this job?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Unschedule',
                    style: 'destructive',
                    onPress: async () => {
                      try {
                        const { schedulingService } = await import('../services/schedulingService');
                        await schedulingService.unscheduleJob(job.id);
                        await loadJob();
                        Alert.alert('Success', 'Job unscheduled');
                      } catch (error: any) {
                        Alert.alert('Error', error.response?.data?.error?.message || 'Failed to unschedule job');
                      }
                    },
                  },
                ]
              );
            }}
          >
            <Text style={[styles.actionButtonText, styles.unscheduleButtonText]}>Unschedule</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.actionButton, styles.scheduleButton]}
          onPress={() => navigation.navigate('ScheduleJob', { jobId: job.id })}
        >
          <Text style={styles.actionButtonText}>📅 Schedule Job</Text>
        </TouchableOpacity>
      )}

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => setStatusModalVisible(true)}
        >
          <Text style={styles.actionButtonText}>Change Status</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.generateQuoteButton]}
          onPress={() => navigation.navigate('GenerateQuote', { jobId: job.id })}
        >
          <Text style={styles.actionButtonText}>Generate Quote</Text>
        </TouchableOpacity>

        {job.status === 'complete' && (
          <TouchableOpacity
            style={[styles.actionButton, styles.generateInvoiceButton]}
            onPress={async () => {
              // Check billing email first
              const billingCheck = await checkJobBillingEmail(job);
              if (!billingCheck.hasEmail) {
                Alert.alert(
                  'Billing Email Required',
                  billingCheck.message || 'A billing email is required to generate invoices. Please add a billing email to the customer\'s billing profile.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Go to Billing Profiles',
                      onPress: () => {
                        navigation.navigate('BillingProfiles', { customerId: job.customerId });
                      },
                    },
                  ]
                );
                return;
              }

              try {
                const { invoiceService } = await import('../services/invoiceService');
                const invoice = await invoiceService.generateInvoice(job.id);
                Alert.alert('Success', 'Invoice generated', [
                  {
                    text: 'OK',
                    onPress: () => navigation.navigate('InvoiceDetail', { invoiceId: invoice.id }),
                  },
                ]);
              } catch (error: any) {
                Alert.alert('Error', error.response?.data?.error?.message || 'Failed to generate invoice');
              }
            }}
          >
            <Text style={styles.actionButtonText}>Generate Invoice</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.actionButton, styles.editButton]}
          onPress={() => navigation.navigate('EditJob', { jobId: job.id })}
        >
          <Text style={[styles.actionButtonText, styles.editButtonText]}>Edit Job</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={handleDelete}
        >
          <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={statusModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setStatusModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Job Status</Text>
            <ScrollView>
              {STATUS_OPTIONS.map((status) => (
                <TouchableOpacity
                  key={status.value}
                  style={[
                    styles.statusOption,
                    job.status === status.value && styles.statusOptionActive,
                  ]}
                  onPress={() => handleStatusChange(status.value)}
                  disabled={updating || job.status === status.value}
                >
                  <View style={[styles.statusDot, { backgroundColor: status.color }]} />
                  <Text style={styles.statusOptionText}>{status.label}</Text>
                  {job.status === status.value && (
                    <Text style={styles.currentStatus}>Current</Text>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setStatusModalVisible(false)}
            >
              <Text style={styles.modalCloseText}>Cancel</Text>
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
  jobNumber: {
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
  },
  uploadButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  uploadButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  uploadButtonDisabled: {
    opacity: 0.5,
  },
  uploadButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  uploadingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    padding: 8,
    backgroundColor: '#E8F0FE',
    borderRadius: 6,
  },
  uploadingText: {
    fontSize: 14,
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
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  generateQuoteButton: {
    backgroundColor: '#FF9500',
  },
  generateInvoiceButton: {
    backgroundColor: '#5856D6',
  },
  editButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  deleteButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  editButtonText: {
    color: '#007AFF',
  },
  deleteButtonText: {
    color: '#FF3B30',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  voiceRecordingContainer: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
  },
  aiPhotoSection: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#f0f7ff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  aiPhotoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  aiPhotoSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  materialsButton: {
    backgroundColor: '#5856D6',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    margin: 20,
    marginBottom: 0,
  },
  materialsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  scheduleSection: {
    backgroundColor: '#e3f2fd',
    padding: 16,
    margin: 20,
    marginBottom: 0,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2196f3',
  },
  scheduleTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1976d2',
    marginBottom: 8,
  },
  scheduleText: {
    fontSize: 14,
    color: '#1976d2',
    marginBottom: 4,
  },
  scheduleButton: {
    backgroundColor: '#34C759',
    margin: 20,
    marginBottom: 0,
  },
  unscheduleButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF3B30',
    marginTop: 12,
  },
  unscheduleButtonText: {
    color: '#FF3B30',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  statusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#f5f5f5',
  },
  statusOptionActive: {
    backgroundColor: '#e3f2fd',
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  statusOptionText: {
    fontSize: 16,
    flex: 1,
  },
  currentStatus: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '600',
  },
  modalCloseButton: {
    marginTop: 20,
    padding: 16,
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  filesLoading: {
    marginVertical: 20,
  },
  noFiles: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  fileItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    marginBottom: 8,
  },
  fileInfo: {
    flex: 1,
    marginRight: 12,
  },
  fileName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  fileMeta: {
    fontSize: 12,
    color: '#666',
  },
  fileActions: {
    flexDirection: 'row',
    gap: 8,
  },
  fileActionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#007AFF',
    borderRadius: 6,
  },
  deleteFileButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  fileActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  deleteFileText: {
    color: '#FF3B30',
  },
});

