/**
 * Add Material to Job Screen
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
import { useRoute, useNavigation } from '@react-navigation/native';
import { jobMaterialsService, AddMaterialData } from '../services/jobMaterialsService';
import { partsService } from '../services/partsService';
import { Part } from '../types';

export default function AddMaterialScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { jobId } = route.params as { jobId: string };

  const [loading, setLoading] = useState(false);
  const [parts, setParts] = useState<Part[]>([]);
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [showPartPicker, setShowPartPicker] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [formData, setFormData] = useState<AddMaterialData>({
    partId: '',
    quantity: 1,
    unit: '',
    source: 'TRUCK_STOCK',
    purchaseOrderId: undefined,
    notes: '',
  });

  useEffect(() => {
    loadParts();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      loadParts();
    } else {
      loadParts(searchQuery);
    }
  }, [searchQuery]);

  const loadParts = async (search?: string) => {
    try {
      const data = await partsService.getParts({ search, isCommon: true });
      setParts(data);
    } catch (error: any) {
      console.error('Failed to load parts:', error);
    }
  };

  const handleSubmit = async () => {
    if (!formData.partId) {
      Alert.alert('Error', 'Please select a part');
      return;
    }

    if (!formData.quantity || formData.quantity <= 0) {
      Alert.alert('Error', 'Please enter a valid quantity');
      return;
    }

    setLoading(true);
    try {
      await jobMaterialsService.addMaterial(jobId, formData);
      Alert.alert('Success', 'Material added successfully', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || 'Failed to add material'
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredParts = parts.filter((part) =>
    part.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    part.partNumber?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.label}>Part *</Text>
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setShowPartPicker(true)}
        >
          <Text style={selectedPart ? styles.pickerText : styles.pickerPlaceholder}>
            {selectedPart ? selectedPart.name : 'Select Part'}
          </Text>
        </TouchableOpacity>
      </View>

      {showPartPicker && (
        <View style={styles.pickerModal}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Select Part</Text>
            <TouchableOpacity onPress={() => setShowPartPicker(false)}>
              <Text style={styles.pickerClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.searchInput}
            placeholder="Search parts..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
          />
          <ScrollView style={styles.pickerList}>
            {filteredParts.map((part) => (
              <TouchableOpacity
                key={part.id}
                style={styles.pickerItem}
                onPress={() => {
                  setSelectedPart(part);
                  setFormData({
                    ...formData,
                    partId: part.id,
                    unit: part.defaultUnit || '',
                  });
                  setShowPartPicker(false);
                  setSearchQuery('');
                }}
              >
                <Text style={styles.pickerItemName}>{part.name}</Text>
                {part.partNumber && (
                  <Text style={styles.pickerItemNumber}>#{part.partNumber}</Text>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.label}>Quantity *</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter quantity"
          value={formData.quantity.toString()}
          onChangeText={(text) => setFormData({ ...formData, quantity: parseFloat(text) || 0 })}
          keyboardType="numeric"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Unit</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., ft, pcs, lbs"
          value={formData.unit}
          onChangeText={(text) => setFormData({ ...formData, unit: text })}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Source *</Text>
        <View style={styles.sourceOptions}>
          {(['TRUCK_STOCK', 'PURCHASE_ORDER', 'OTHER'] as const).map((source) => (
            <TouchableOpacity
              key={source}
              style={[
                styles.sourceOption,
                formData.source === source && styles.sourceOptionActive,
              ]}
              onPress={() => setFormData({ ...formData, source })}
            >
              <Text
                style={[
                  styles.sourceOptionText,
                  formData.source === source && styles.sourceOptionTextActive,
                ]}
              >
                {source === 'TRUCK_STOCK' && '🚚 Truck Stock'}
                {source === 'PURCHASE_ORDER' && '📦 Purchase Order'}
                {source === 'OTHER' && '📋 Other'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Notes</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Additional notes..."
          value={formData.notes}
          onChangeText={(text) => setFormData({ ...formData, notes: text })}
          multiline
          numberOfLines={3}
        />
      </View>

      <TouchableOpacity
        style={[styles.submitButton, loading && styles.submitButtonDisabled]}
        onPress={handleSubmit}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>Add Material</Text>
        )}
      </TouchableOpacity>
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
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  picker: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
  },
  pickerText: {
    fontSize: 16,
    color: '#333',
  },
  pickerPlaceholder: {
    fontSize: 16,
    color: '#999',
  },
  pickerModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#fff',
    zIndex: 1000,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  pickerClose: {
    fontSize: 24,
    color: '#666',
  },
  searchInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    margin: 20,
    fontSize: 16,
  },
  pickerList: {
    flex: 1,
  },
  pickerItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  pickerItemName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  pickerItemNumber: {
    fontSize: 14,
    color: '#666',
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  sourceOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  sourceOption: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  sourceOptionActive: {
    backgroundColor: '#007AFF',
  },
  sourceOptionText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  sourceOptionTextActive: {
    color: '#fff',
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
});


