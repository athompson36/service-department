/**
 * Upload Receipt Screen
 * Capture or select receipt photo and upload
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  TextInput,
  ScrollView,
  Modal,
  FlatList,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { receiptService } from '../services/receiptService';
import { jobService } from '../services/jobService';
import { Job } from '../types';

// Common expense categories
const EXPENSE_CATEGORIES = [
  'Gas',
  'Fuel',
  'Travel',
  'Meals',
  'Supplies',
  'Tools',
  'Equipment',
  'Parking',
  'Tolls',
  'Lodging',
  'Other',
];

export default function UploadReceiptScreen() {
  const navigation = useNavigation();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState('');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [showJobPicker, setShowJobPicker] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  useEffect(() => {
    loadJobs();
  }, []);

  const loadJobs = async () => {
    try {
      setLoadingJobs(true);
      const jobList = await jobService.getJobs();
      setJobs(jobList);
    } catch (error: any) {
      console.error('Error loading jobs:', error);
      // Don't show error alert, just continue without job selection
    } finally {
      setLoadingJobs(false);
    }
  };

  const requestPermissions = async () => {
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    const { status: libraryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (cameraStatus !== 'granted' || libraryStatus !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Camera and photo library permissions are required to upload receipts.'
      );
      return false;
    }
    return true;
  };

  const handleTakePhoto = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.9,
        allowsEditing: true,
        aspect: [4, 3],
      });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const handleSelectPhoto = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.9,
        allowsEditing: true,
        aspect: [4, 3],
      });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error selecting photo:', error);
      Alert.alert('Error', 'Failed to select photo');
    }
  };

  const handleUpload = async () => {
    if (!imageUri) {
      Alert.alert('Error', 'Please select or take a photo first');
      return;
    }

    try {
      setUploading(true);
      const receipt = await receiptService.uploadReceipt(
        imageUri,
        notes || undefined,
        selectedJob?.id,
        selectedCategory || undefined
      );
      
      const successMessage = selectedJob
        ? `Receipt uploaded and assigned to Job ${selectedJob.jobNumber || selectedJob.id}!`
        : 'Receipt uploaded and processed successfully!';
      
      Alert.alert(
        'Success',
        successMessage,
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error: any) {
      console.error('Error uploading receipt:', error);
      Alert.alert('Error', error.message || 'Failed to upload receipt');
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Image Preview */}
        {imageUri ? (
          <View style={styles.imageContainer}>
            <Image source={{ uri: imageUri }} style={styles.previewImage} />
            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => setImageUri(null)}
            >
              <Text style={styles.removeButtonText}>Remove</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.placeholderContainer}>
            <Text style={styles.placeholderText}>No receipt selected</Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.button, styles.cameraButton]}
            onPress={handleTakePhoto}
            disabled={uploading}
          >
            <Text style={styles.buttonText}>📷 Take Photo</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.libraryButton]}
            onPress={handleSelectPhoto}
            disabled={uploading}
          >
            <Text style={styles.buttonText}>🖼️ Select from Library</Text>
          </TouchableOpacity>
        </View>

        {/* Job Selection */}
        <View style={styles.selectionContainer}>
          <Text style={styles.label}>Apply to Job (Optional)</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowJobPicker(true)}
            disabled={uploading || loadingJobs}
          >
            <Text style={[styles.pickerButtonText, !selectedJob && styles.placeholderText]}>
              {selectedJob
                ? `Job ${selectedJob.jobNumber || selectedJob.id} - ${selectedJob.customer?.name || 'Unknown'}`
                : 'Select a job...'}
            </Text>
            {selectedJob && (
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  setSelectedJob(null);
                }}
                style={styles.clearButton}
              >
                <Text style={styles.clearButtonText}>✕</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </View>

        {/* Category Selection */}
        <View style={styles.selectionContainer}>
          <Text style={styles.label}>Category (Optional)</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowCategoryPicker(true)}
            disabled={uploading}
          >
            <Text style={[styles.pickerButtonText, !selectedCategory && styles.placeholderText]}>
              {selectedCategory || 'Select category...'}
            </Text>
            {selectedCategory && (
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  setSelectedCategory(null);
                }}
                style={styles.clearButton}
              >
                <Text style={styles.clearButtonText}>✕</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </View>

        {/* Notes */}
        <View style={styles.notesContainer}>
          <Text style={styles.label}>Notes (Optional)</Text>
          <TextInput
            style={styles.notesInput}
            value={notes}
            onChangeText={setNotes}
            placeholder="Add any notes about this receipt..."
            placeholderTextColor="#8E8E93"
            multiline
            numberOfLines={4}
          />
        </View>

        {/* Upload Button */}
        <TouchableOpacity
          style={[styles.uploadButton, (!imageUri || uploading) && styles.uploadButtonDisabled]}
          onPress={handleUpload}
          disabled={!imageUri || uploading}
        >
          {uploading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.uploadButtonText}>Upload & Process Receipt</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.infoText}>
          {selectedCategory
            ? `Receipt will be categorized as "${selectedCategory}"${selectedJob ? ` and assigned to Job ${selectedJob.jobNumber || selectedJob.id}` : ''}.`
            : 'The receipt will be automatically scanned and categorized using AI.'}
        </Text>
      </View>

      {/* Job Picker Modal */}
      <Modal
        visible={showJobPicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowJobPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Job</Text>
              <TouchableOpacity
                onPress={() => setShowJobPicker(false)}
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
            {loadingJobs ? (
              <ActivityIndicator size="large" color="#007AFF" style={styles.modalLoading} />
            ) : (
              <FlatList
                data={jobs}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.jobOption}
                    onPress={() => {
                      setSelectedJob(item);
                      setShowJobPicker(false);
                    }}
                  >
                    <Text style={styles.jobOptionText}>
                      {item.jobNumber || 'New'} - {item.customer?.name || 'Unknown Customer'}
                    </Text>
                    <Text style={styles.jobOptionSubtext}>
                      {item.jobSiteAddressLine1}, {item.city}, {item.state}
                    </Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>No jobs available</Text>
                  </View>
                }
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Category Picker Modal */}
      <Modal
        visible={showCategoryPicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCategoryPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Category</Text>
              <TouchableOpacity
                onPress={() => setShowCategoryPicker(false)}
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={EXPENSE_CATEGORIES}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.categoryOption}
                  onPress={() => {
                    setSelectedCategory(item);
                    setShowCategoryPicker(false);
                  }}
                >
                  <Text style={styles.categoryOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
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
  content: {
    padding: 16,
  },
  imageContainer: {
    marginBottom: 20,
  },
  previewImage: {
    width: '100%',
    height: 300,
    borderRadius: 12,
    backgroundColor: '#1C1C1E',
  },
  removeButton: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#FF3B30',
    borderRadius: 8,
    alignItems: 'center',
  },
  removeButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  placeholderContainer: {
    height: 300,
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#2C2C2E',
    borderStyle: 'dashed',
  },
  placeholderText: {
    color: '#8E8E93',
    fontSize: 16,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  cameraButton: {
    borderColor: '#007AFF',
  },
  libraryButton: {
    borderColor: '#34C759',
  },
  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  notesContainer: {
    marginBottom: 20,
  },
  label: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  notesInput: {
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 12,
    color: '#FFF',
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#2C2C2E',
    minHeight: 100,
    textAlignVertical: 'top',
  },
  uploadButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  uploadButtonDisabled: {
    backgroundColor: '#2C2C2E',
    opacity: 0.5,
  },
  uploadButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
  },
  infoText: {
    color: '#8E8E93',
    fontSize: 12,
    textAlign: 'center',
  },
  selectionContainer: {
    marginBottom: 20,
  },
  pickerButton: {
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2C2C2E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerButtonText: {
    color: '#FFF',
    fontSize: 16,
    flex: 1,
  },
  clearButton: {
    padding: 4,
    marginLeft: 8,
  },
  clearButtonText: {
    color: '#FF3B30',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
  },
  modalTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '700',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalCloseButtonText: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: 'bold',
  },
  modalLoading: {
    padding: 40,
  },
  jobOption: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
  },
  jobOptionText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  jobOptionSubtext: {
    color: '#8E8E93',
    fontSize: 14,
  },
  categoryOption: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
  },
  categoryOptionText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#8E8E93',
    fontSize: 16,
  },
});





