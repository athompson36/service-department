/**
 * Create Job Screen
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { jobService, CreateJobData } from '../services/jobService';
import { customerService } from '../services/customerService';
import { Customer } from '../types';
import JobInterpretationAI from '../components/JobInterpretationAI';
import PhotoUploadWithAnalysis from '../components/PhotoUploadWithAnalysis';
import VoiceRecording from '../components/VoiceRecording';

export default function CreateJobScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { customerId: preSelectedCustomerId, jobId } = (route.params as { customerId?: string; jobId?: string }) || {};
  
  const [loading, setLoading] = useState(false);
  const [loadingJob, setLoadingJob] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);

  const [formData, setFormData] = useState<CreateJobData>({
    customerId: '',
    jobSiteAddressLine1: '',
    jobSiteAddressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'USA',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    notes: '',
  });

  useEffect(() => {
    loadCustomers();
    if (jobId) {
      setIsEditMode(true);
      loadJob();
    }
  }, [jobId]);

  useEffect(() => {
    if (preSelectedCustomerId && customers.length > 0 && !isEditMode) {
      const customer = customers.find(c => c.id === preSelectedCustomerId);
      if (customer) {
        setSelectedCustomer(customer);
        setFormData({ ...formData, customerId: customer.id });
      }
    }
  }, [preSelectedCustomerId, customers, isEditMode]);

  const loadJob = async () => {
    if (!jobId) return;
    
    setLoadingJob(true);
    try {
      const job = await jobService.getJob(jobId);
      
      // Find and set customer
      const customer = customers.find(c => c.id === job.customerId) || 
        await customerService.getCustomer(job.customerId);
      setSelectedCustomer(customer);
      
      // Populate form with job data
      setFormData({
        customerId: job.customerId,
        jobSiteAddressLine1: job.jobSiteAddressLine1 || '',
        jobSiteAddressLine2: job.jobSiteAddressLine2 || '',
        city: job.city || '',
        state: job.state || '',
        postalCode: job.postalCode || '',
        country: job.country || 'USA',
        contactName: job.contactName || '',
        contactPhone: job.contactPhone || '',
        contactEmail: job.contactEmail || '',
        notes: job.notes || '',
      });
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load job');
      navigation.goBack();
    } finally {
      setLoadingJob(false);
    }
  };

  const loadCustomers = async () => {
    try {
      const data = await customerService.getCustomers();
      setCustomers(data);
    } catch (error: any) {
      Alert.alert('Error', 'Failed to load customers');
    }
  };

  const handleSubmit = async () => {
    if (!formData.customerId) {
      Alert.alert('Error', 'Please select a customer');
      return;
    }

    if (!formData.jobSiteAddressLine1 || !formData.city || !formData.state || !formData.postalCode) {
      Alert.alert('Error', 'Please fill in all required address fields');
      return;
    }

    setLoading(true);
    try {
      if (isEditMode && jobId) {
        // Update existing job
        const job = await jobService.updateJob(jobId, formData);
        Alert.alert('Success', 'Job updated successfully', [
          {
            text: 'OK',
            onPress: () => navigation.navigate('JobDetail', { jobId: job.id }),
          },
        ]);
      } else {
        // Create new job
        const job = await jobService.createJob(formData);
        Alert.alert('Success', 'Job created successfully', [
          {
            text: 'OK',
            onPress: () => navigation.navigate('JobDetail', { jobId: job.id }),
          },
        ]);
      }
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || (isEditMode ? 'Failed to update job' : 'Failed to create job')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.label}>Customer *</Text>
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setShowCustomerPicker(true)}
        >
          <Text style={selectedCustomer ? styles.pickerText : styles.pickerPlaceholder}>
            {selectedCustomer ? selectedCustomer.name : 'Select Customer'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Job Site Address *</Text>
        <TextInput
          style={styles.input}
          placeholder="Address Line 1"
          value={formData.jobSiteAddressLine1}
          onChangeText={(text) => setFormData({ ...formData, jobSiteAddressLine1: text })}
        />
        <TextInput
          style={styles.input}
          placeholder="Address Line 2 (optional)"
          value={formData.jobSiteAddressLine2}
          onChangeText={(text) => setFormData({ ...formData, jobSiteAddressLine2: text })}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="City *"
            value={formData.city}
            onChangeText={(text) => setFormData({ ...formData, city: text })}
          />
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="State *"
            value={formData.state}
            onChangeText={(text) => setFormData({ ...formData, state: text })}
            maxLength={2}
            autoCapitalize="characters"
          />
        </View>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="ZIP Code *"
            value={formData.postalCode}
            onChangeText={(text) => setFormData({ ...formData, postalCode: text })}
            keyboardType="numeric"
          />
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="Country"
            value={formData.country}
            onChangeText={(text) => setFormData({ ...formData, country: text })}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Information</Text>
        <TextInput
          style={styles.input}
          placeholder="Contact Name"
          value={formData.contactName}
          onChangeText={(text) => setFormData({ ...formData, contactName: text })}
        />
        <TextInput
          style={styles.input}
          placeholder="Contact Phone"
          value={formData.contactPhone}
          onChangeText={(text) => setFormData({ ...formData, contactPhone: text })}
          keyboardType="phone-pad"
        />
        <TextInput
          style={styles.input}
          placeholder="Contact Email"
          value={formData.contactEmail}
          onChangeText={(text) => setFormData({ ...formData, contactEmail: text })}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Notes</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Job notes, description, etc."
          value={formData.notes}
          onChangeText={(text) => setFormData({ ...formData, notes: text })}
          multiline
          numberOfLines={4}
        />
        
        {/* Voice Recording */}
        <View style={styles.voiceRecordingContainer}>
          <VoiceRecording
            initialTranscription={formData.notes}
            placeholder="Record voice notes for this job..."
            onTranscriptionChange={(transcription) => {
              setFormData({ ...formData, notes: transcription });
            }}
            onTranscriptionComplete={(transcription) => {
              if (transcription.trim()) {
                setFormData({ ...formData, notes: transcription });
              }
            }}
          />
        </View>

        {formData.notes && (
          <JobInterpretationAI
            jobNotes={formData.notes}
            onInterpretationComplete={(result) => {
              // Optionally update notes with interpreted scope
              if (result.scope) {
                Alert.alert(
                  'AI Interpretation Complete',
                  `Scope: ${result.scope}\n\nWould you like to update the notes with the interpreted scope?`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Update',
                      onPress: () => {
                        setFormData({
                          ...formData,
                          notes: `${formData.notes}\n\n--- AI Interpretation ---\n${result.scope}`,
                        });
                      },
                    },
                  ]
                );
              }
            }}
            onMaterialsDetected={(materials) => {
              Alert.alert(
                'Materials Detected',
                `AI detected ${materials.length} materials. You can add them after creating the job.`
              );
            }}
          />
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Job Photos (Optional)</Text>
        <PhotoUploadWithAnalysis
          onAnalysisComplete={(result) => {
            Alert.alert(
              'Photo Analysis Complete',
              `Detected ${result.materials.length} materials and ${result.observations.length} observations.`
            );
          }}
          onMaterialsDetected={(materials) => {
            Alert.alert(
              'Materials Detected',
              `AI detected ${materials.length} materials from photos. You can add them after creating the job.`
            );
          }}
        />
      </View>

      {loadingJob ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading job...</Text>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>{isEditMode ? 'Update Job' : 'Create Job'}</Text>
          )}
        </TouchableOpacity>
      )}

      {showCustomerPicker && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Customer</Text>
            <ScrollView>
              {customers.map((customer) => (
                <TouchableOpacity
                  key={customer.id}
                  style={styles.customerOption}
                  onPress={() => {
                    setSelectedCustomer(customer);
                    setFormData({ ...formData, customerId: customer.id });
                    setShowCustomerPicker(false);
                  }}
                >
                  <Text style={styles.customerOptionText}>{customer.name}</Text>
                  {customer.phone && (
                    <Text style={styles.customerOptionSubtext}>{customer.phone}</Text>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowCustomerPicker(false)}
            >
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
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
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  picker: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  pickerText: {
    fontSize: 16,
    color: '#333',
  },
  pickerPlaceholder: {
    fontSize: 16,
    color: '#999',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    margin: 20,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
  customerOption: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  customerOptionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  customerOptionSubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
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
  voiceRecordingContainer: {
    marginTop: 12,
    marginBottom: 12,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
});

