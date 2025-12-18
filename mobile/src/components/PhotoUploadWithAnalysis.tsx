/**
 * Photo Upload with AI Analysis Component
 * Upload photos and display AI analysis results
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  ScrollView,
  Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { transcriptionService } from '../services/transcriptionService';

export interface ImageAnalysisResult {
  materials: Array<{ partName: string; quantity?: number; notes?: string }>;
  observations: string[];
  workScope?: string;
  estimatedDifficulty?: 'low' | 'medium' | 'high';
}

export interface PhotoUploadWithAnalysisProps {
  onAnalysisComplete?: (result: ImageAnalysisResult) => void;
  onMaterialsDetected?: (materials: Array<{ partName: string; quantity?: number; notes?: string }>) => void;
  maxPhotos?: number;
}

export default function PhotoUploadWithAnalysis({
  onAnalysisComplete,
  onMaterialsDetected,
  maxPhotos = 10,
}: PhotoUploadWithAnalysisProps) {
  const [photos, setPhotos] = useState<Array<{ uri: string; id: string }>>([]);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<ImageAnalysisResult | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const requestPermissions = async () => {
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    const { status: libraryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (cameraStatus !== 'granted' || libraryStatus !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Camera and photo library permissions are required to upload photos.'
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
        quality: 0.8,
        allowsEditing: true,
        aspect: [4, 3],
      });

      if (!result.canceled && result.assets[0]) {
        addPhoto(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const handlePickFromLibrary = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets) {
        const remainingSlots = maxPhotos - photos.length;
        const photosToAdd = result.assets.slice(0, remainingSlots);
        photosToAdd.forEach(asset => addPhoto(asset.uri));
      }
    } catch (error) {
      console.error('Error picking photos:', error);
      Alert.alert('Error', 'Failed to pick photos');
    }
  };

  const addPhoto = (uri: string) => {
    if (photos.length >= maxPhotos) {
      Alert.alert('Limit Reached', `Maximum ${maxPhotos} photos allowed`);
      return;
    }

    const newPhoto = {
      uri,
      id: `photo_${Date.now()}_${Math.random()}`,
    };
    setPhotos(prev => [...prev, newPhoto]);
  };

  const removePhoto = (id: string) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
    setUploadedUrls(prev => {
      const photo = photos.find(p => p.id === id);
      if (photo) {
        // Remove corresponding URL if it exists
        return prev.filter(url => url !== photo.uri);
      }
      return prev;
    });
  };

  const uploadPhotos = async (): Promise<string[]> => {
    // In a real implementation, you would upload photos to a file service
    // For now, we'll use the local URIs (in production, these should be uploaded first)
    // The backend expects URLs, so we need to upload them first
    Alert.alert(
      'Note',
      'Photo upload to server is required before analysis. In production, photos will be uploaded first, then analyzed.'
    );
    
    // Return local URIs for now (backend would need to accept base64 or we need file upload)
    return photos.map(p => p.uri);
  };

  const handleAnalyze = async () => {
    if (photos.length === 0) {
      Alert.alert('No Photos', 'Please add at least one photo to analyze');
      return;
    }

    setAnalyzing(true);
    try {
      // Upload photos first (in production)
      const imageUrls = await uploadPhotos();
      
      // Analyze images
      const result = await transcriptionService.analyzeJobImages(imageUrls);
      setAnalysisResult(result);
      setShowAnalysis(true);

      if (onAnalysisComplete) {
        onAnalysisComplete(result);
      }

      if (onMaterialsDetected && result.materials.length > 0) {
        onMaterialsDetected(result.materials);
      }
    } catch (error: any) {
      console.error('Analysis error:', error);
      Alert.alert(
        'Analysis Error',
        error.response?.data?.error?.message || 'Failed to analyze images. Please try again.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const getDifficultyColor = (difficulty?: string): string => {
    switch (difficulty) {
      case 'low':
        return '#34C759';
      case 'medium':
        return '#FF9500';
      case 'high':
        return '#FF3B30';
      default:
        return '#8E8E93';
    }
  };

  const getDifficultyLabel = (difficulty?: string): string => {
    switch (difficulty) {
      case 'low':
        return 'Low';
      case 'medium':
        return 'Medium';
      case 'high':
        return 'High';
      default:
        return 'Unknown';
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.photoGrid}>
        {photos.map((photo) => (
          <View key={photo.id} style={styles.photoContainer}>
            <TouchableOpacity onPress={() => setSelectedPhoto(photo.uri)}>
              <Image source={{ uri: photo.uri }} style={styles.photo} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => removePhoto(photo.id)}
            >
              <Text style={styles.removeButtonText}>×</Text>
            </TouchableOpacity>
          </View>
        ))}
        
        {photos.length < maxPhotos && (
          <TouchableOpacity
            style={styles.addPhotoButton}
            onPress={() => {
              Alert.alert(
                'Add Photo',
                'Choose how you want to add a photo',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Take Photo', onPress: handleTakePhoto },
                  { text: 'Choose from Library', onPress: handlePickFromLibrary },
                ]
              );
            }}
          >
            <Text style={styles.addPhotoText}>+</Text>
            <Text style={styles.addPhotoLabel}>Add Photo</Text>
          </TouchableOpacity>
        )}
      </View>

      {photos.length > 0 && (
        <TouchableOpacity
          style={[styles.analyzeButton, analyzing && styles.analyzeButtonDisabled]}
          onPress={handleAnalyze}
          disabled={analyzing}
        >
          {analyzing ? (
            <>
              <ActivityIndicator color="#fff" />
              <Text style={styles.analyzeButtonText}>Analyzing...</Text>
            </>
          ) : (
            <Text style={styles.analyzeButtonText}>🤖 Analyze with AI</Text>
          )}
        </TouchableOpacity>
      )}

      {analysisResult && (
        <TouchableOpacity
          style={styles.viewAnalysisButton}
          onPress={() => setShowAnalysis(true)}
        >
          <Text style={styles.viewAnalysisButtonText}>View Analysis Results</Text>
        </TouchableOpacity>
      )}

      {/* Analysis Results Modal */}
      <Modal
        visible={showAnalysis}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowAnalysis(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>AI Analysis Results</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowAnalysis(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {analysisResult?.workScope && (
              <View style={styles.analysisSection}>
                <Text style={styles.sectionTitle}>Work Scope</Text>
                <Text style={styles.sectionText}>{analysisResult.workScope}</Text>
              </View>
            )}

            {analysisResult?.estimatedDifficulty && (
              <View style={styles.analysisSection}>
                <Text style={styles.sectionTitle}>Estimated Difficulty</Text>
                <View style={[
                  styles.difficultyBadge,
                  { backgroundColor: getDifficultyColor(analysisResult.estimatedDifficulty) }
                ]}>
                  <Text style={styles.difficultyText}>
                    {getDifficultyLabel(analysisResult.estimatedDifficulty)}
                  </Text>
                </View>
              </View>
            )}

            {analysisResult?.materials && analysisResult.materials.length > 0 && (
              <View style={styles.analysisSection}>
                <Text style={styles.sectionTitle}>
                  Detected Materials ({analysisResult.materials.length})
                </Text>
                {analysisResult.materials.map((material, index) => (
                  <View key={index} style={styles.materialItem}>
                    <Text style={styles.materialName}>{material.partName}</Text>
                    {material.quantity && (
                      <Text style={styles.materialQuantity}>Qty: {material.quantity}</Text>
                    )}
                    {material.notes && (
                      <Text style={styles.materialNotes}>{material.notes}</Text>
                    )}
                  </View>
                ))}
              </View>
            )}

            {analysisResult?.observations && analysisResult.observations.length > 0 && (
              <View style={styles.analysisSection}>
                <Text style={styles.sectionTitle}>
                  Observations ({analysisResult.observations.length})
                </Text>
                {analysisResult.observations.map((observation, index) => (
                  <View key={index} style={styles.observationItem}>
                    <Text style={styles.observationText}>• {observation}</Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Photo Preview Modal */}
      <Modal
        visible={selectedPhoto !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPhoto(null)}
      >
        <TouchableOpacity
          style={styles.previewModal}
          activeOpacity={1}
          onPress={() => setSelectedPhoto(null)}
        >
          {selectedPhoto && (
            <Image source={{ uri: selectedPhoto }} style={styles.previewImage} />
          )}
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
  },
  photoContainer: {
    position: 'relative',
    width: 100,
    height: 100,
  },
  photo: {
    width: 100,
    height: 100,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  removeButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF3B30',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  removeButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    lineHeight: 20,
  },
  addPhotoButton: {
    width: 100,
    height: 100,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f9f9f9',
  },
  addPhotoText: {
    fontSize: 32,
    color: '#007AFF',
    marginBottom: 4,
  },
  addPhotoLabel: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '500',
  },
  analyzeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    padding: 14,
    borderRadius: 8,
    gap: 8,
  },
  analyzeButtonDisabled: {
    opacity: 0.6,
  },
  analyzeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  viewAnalysisButton: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    alignItems: 'center',
  },
  viewAnalysisButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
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
  closeButton: {
    padding: 8,
  },
  closeButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  analysisSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  sectionText: {
    fontSize: 16,
    color: '#666',
    lineHeight: 24,
  },
  difficultyBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  difficultyText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  materialItem: {
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 8,
  },
  materialName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  materialQuantity: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  materialNotes: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  observationItem: {
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 8,
  },
  observationText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  previewModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: '90%',
    height: '90%',
    resizeMode: 'contain',
  },
});









