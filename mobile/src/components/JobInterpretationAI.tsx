/**
 * Job Interpretation AI Component
 * Uses Job Interpretation Agent to analyze job notes and suggest materials/labor
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
} from 'react-native';
import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface JobInterpretationResult {
  scope: string;
  materials: Array<{ partName: string; quantity?: number; notes?: string }>;
  labor: {
    estimatedHours: number;
    description: string;
    skillLevel: string;
  };
  specialRequirements: string[];
  difficulty: 'low' | 'medium' | 'high';
}

export interface JobInterpretationAIProps {
  jobNotes: string;
  jobPhotos?: string[];
  onInterpretationComplete?: (result: JobInterpretationResult) => void;
  onMaterialsDetected?: (materials: Array<{ partName: string; quantity?: number; notes?: string }>) => void;
}

export default function JobInterpretationAI({
  jobNotes,
  jobPhotos = [],
  onInterpretationComplete,
  onMaterialsDetected,
}: JobInterpretationAIProps) {
  const [interpreting, setInterpreting] = useState(false);
  const [result, setResult] = useState<JobInterpretationResult | null>(null);
  const [showResult, setShowResult] = useState(false);

  const handleInterpret = async () => {
    if (!jobNotes.trim() && jobPhotos.length === 0) {
      Alert.alert('No Input', 'Please provide job notes or photos to interpret');
      return;
    }

    setInterpreting(true);
    try {
      const response = await apiClient.post<ApiResponse<JobInterpretationResult>>(
        '/jobs/interpret',
        {
          notes: jobNotes,
          imageUrls: jobPhotos,
        }
      );

      const interpretation = response.data.data;
      setResult(interpretation);
      setShowResult(true);

      if (onInterpretationComplete) {
        onInterpretationComplete(interpretation);
      }

      if (onMaterialsDetected && interpretation.materials.length > 0) {
        onMaterialsDetected(interpretation.materials);
      }
    } catch (error: any) {
      console.error('Interpretation error:', error);
      Alert.alert(
        'Interpretation Error',
        error.response?.data?.error?.message || 'Failed to interpret job. Please try again.'
      );
    } finally {
      setInterpreting(false);
    }
  };

  const getDifficultyColor = (difficulty: string): string => {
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

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.button, interpreting && styles.buttonDisabled]}
        onPress={handleInterpret}
        disabled={interpreting}
      >
        {interpreting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Text style={styles.buttonIcon}>🤖</Text>
            <Text style={styles.buttonText}>Interpret Job with AI</Text>
          </>
        )}
      </TouchableOpacity>

      {result && (
        <Modal
          visible={showResult}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowResult(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>AI Job Interpretation</Text>
                <TouchableOpacity onPress={() => setShowResult(false)}>
                  <Text style={styles.modalClose}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Scope of Work</Text>
                  <Text style={styles.sectionText}>{result.scope}</Text>
                </View>

                {result.materials.length > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Materials Detected</Text>
                    {result.materials.map((material, index) => (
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

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Labor Estimate</Text>
                  <Text style={styles.sectionText}>
                    {result.labor.estimatedHours} hours - {result.labor.description}
                  </Text>
                  <Text style={styles.sectionSubtext}>Skill Level: {result.labor.skillLevel}</Text>
                </View>

                {result.specialRequirements.length > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Special Requirements</Text>
                    {result.specialRequirements.map((req, index) => (
                      <Text key={index} style={styles.requirementItem}>• {req}</Text>
                    ))}
                  </View>
                )}

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Difficulty</Text>
                  <View
                    style={[
                      styles.difficultyBadge,
                      { backgroundColor: `${getDifficultyColor(result.difficulty)}20` },
                    ]}
                  >
                    <Text
                      style={[
                        styles.difficultyText,
                        { color: getDifficultyColor(result.difficulty) },
                      ]}
                    >
                      {result.difficulty.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.modalButton}
                  onPress={() => setShowResult(false)}
                >
                  <Text style={styles.modalButtonText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonIcon: {
    fontSize: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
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
    maxHeight: '90%',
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
  modalClose: {
    fontSize: 24,
    color: '#666',
  },
  modalBody: {
    padding: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  sectionText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  sectionSubtext: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  materialItem: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  materialName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  materialQuantity: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  materialNotes: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  requirementItem: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  difficultyBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  modalButton: {
    backgroundColor: '#007AFF',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});









