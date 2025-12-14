/**
 * Add Material to Job Screen
 * Fully integrated with parts database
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
  Modal,
  FlatList,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { jobMaterialsService, AddMaterialData } from '../services/jobMaterialsService';
import { partsService } from '../services/partsService';
import apiClient from '../config/api';
import { Part } from '../types';

export default function AddMaterialScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { jobId } = route.params as { jobId: string };

  const [loading, setLoading] = useState(false);
  const [parts, setParts] = useState<Part[]>([]);
  const [mostUsedParts, setMostUsedParts] = useState<Part[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [showPartPicker, setShowPartPicker] = useState(false);
  const [showCreatePart, setShowCreatePart] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>();
  const [showCommonOnly, setShowCommonOnly] = useState(false);
  const [showTruckStockOnly, setShowTruckStockOnly] = useState(false);

  const [formData, setFormData] = useState<AddMaterialData>({
    partId: '',
    quantity: 1,
    unit: '',
    source: 'TRUCK_STOCK',
    purchaseOrderId: undefined,
    notes: '',
  });

  // Create part form state
  const [newPartData, setNewPartData] = useState({
    name: '',
    category: '',
    partNumber: '',
    description: '',
    defaultUnit: 'each',
    isCommon: false,
    isTruckStock: false,
  });

  useEffect(() => {
    loadParts();
    loadMostUsedParts();
    loadCategories();
  }, []);

  // Debounce search to avoid too many API calls
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadParts();
    }, 300); // 300ms debounce

    return () => clearTimeout(timeoutId);
  }, [searchQuery, selectedCategory, showCommonOnly, showTruckStockOnly]);

  const loadParts = async () => {
    try {
      const data = await partsService.getParts({
        search: searchQuery.trim() || undefined,
        category: selectedCategory,
        isCommon: showCommonOnly || undefined,
        isTruckStock: showTruckStockOnly || undefined,
      });
      setParts(data);
    } catch (error: any) {
      console.error('Failed to load parts:', error);
      Alert.alert('Error', 'Failed to load parts. Please try again.');
    }
  };

  const loadMostUsedParts = async () => {
    try {
      const data = await partsService.getMostUsed(10);
      setMostUsedParts(data);
    } catch (error: any) {
      console.error('Failed to load most used parts:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await partsService.getCategories();
      setCategories(data);
    } catch (error: any) {
      console.error('Failed to load categories:', error);
    }
  };

  const handleCreatePart = async () => {
    if (!newPartData.name || !newPartData.category) {
      Alert.alert('Error', 'Name and category are required');
      return;
    }

    try {
      setLoading(true);
      const response = await apiClient.post('/parts', {
        name: newPartData.name.trim(),
        category: newPartData.category.trim(),
        partNumber: newPartData.partNumber.trim() || undefined,
        description: newPartData.description.trim() || undefined,
        defaultUnit: newPartData.defaultUnit.trim() || 'each',
        isCommon: newPartData.isCommon,
        isTruckStock: newPartData.isTruckStock,
      });

      const newPart = response.data.data;
      
      // Select the newly created part
      setSelectedPart(newPart);
      setFormData({
        ...formData,
        partId: newPart.id,
        unit: newPart.defaultUnit || '',
      });
      setShowCreatePart(false);
      setShowPartPicker(false);
      
      // Reset form
      setNewPartData({
        name: '',
        category: '',
        partNumber: '',
        description: '',
        defaultUnit: 'each',
        isCommon: false,
        isTruckStock: false,
      });
      
      // Reload parts list
      loadParts();
      loadMostUsedParts();
      Alert.alert('Success', 'Part created successfully');
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || 'Failed to create part'
      );
    } finally {
      setLoading(false);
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

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>Part *</Text>
          <TouchableOpacity
            style={styles.createPartButton}
            onPress={() => setShowCreatePart(true)}
          >
            <Text style={styles.createPartButtonText}>+ New Part</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setShowPartPicker(true)}
        >
          <Text style={selectedPart ? styles.pickerText : styles.pickerPlaceholder}>
            {selectedPart ? selectedPart.name : 'Select Part'}
          </Text>
        </TouchableOpacity>
        {selectedPart && (
          <View style={styles.selectedPartInfo}>
            {selectedPart.category && (
              <Text style={styles.partInfoText}>Category: {selectedPart.category}</Text>
            )}
            {selectedPart.partNumber && (
              <Text style={styles.partInfoText}>Part #: {selectedPart.partNumber}</Text>
            )}
            {selectedPart._count && (
              <Text style={styles.partInfoText}>
                Used in {selectedPart._count.jobMaterials} jobs
              </Text>
            )}
          </View>
        )}
      </View>

      {/* Part Picker Modal */}
      <Modal
        visible={showPartPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowPartPicker(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Part</Text>
            <TouchableOpacity onPress={() => setShowPartPicker(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search parts by name, part number, or description..."
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                style={styles.clearButton}
                onPress={() => setSearchQuery('')}
              >
                <Text style={styles.clearButtonText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Filters */}
          <View style={styles.filtersContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <TouchableOpacity
                style={[styles.filterChip, !selectedCategory && styles.filterChipActive]}
                onPress={() => setSelectedCategory(undefined)}
              >
                <Text style={[styles.filterChipText, !selectedCategory && styles.filterChipTextActive]}>
                  All Categories
                </Text>
              </TouchableOpacity>
              {categories.map((category) => (
                <TouchableOpacity
                  key={category}
                  style={[styles.filterChip, selectedCategory === category && styles.filterChipActive]}
                  onPress={() => setSelectedCategory(category)}
                >
                  <Text style={[styles.filterChipText, selectedCategory === category && styles.filterChipTextActive]}>
                    {category}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[styles.toggle, showCommonOnly && styles.toggleActive]}
              onPress={() => setShowCommonOnly(!showCommonOnly)}
            >
              <Text style={[styles.toggleText, showCommonOnly && styles.toggleTextActive]}>
                ⭐ Common Only
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggle, showTruckStockOnly && styles.toggleActive]}
              onPress={() => setShowTruckStockOnly(!showTruckStockOnly)}
            >
              <Text style={[styles.toggleText, showTruckStockOnly && styles.toggleTextActive]}>
                🚚 Truck Stock
              </Text>
            </TouchableOpacity>
          </View>

          {/* Most Used Parts Section */}
          {mostUsedParts.length > 0 && searchQuery === '' && (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Most Used</Text>
            </View>
          )}

          <FlatList
            data={searchQuery === '' && mostUsedParts.length > 0 ? mostUsedParts : parts}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.partItem}
                onPress={() => {
                  setSelectedPart(item);
                  setFormData({
                    ...formData,
                    partId: item.id,
                    unit: item.defaultUnit || '',
                  });
                  setShowPartPicker(false);
                  setSearchQuery('');
                }}
              >
                <View style={styles.partItemContent}>
                  <View style={styles.partItemInfo}>
                    <Text style={styles.partItemName}>{item.name}</Text>
                    {item.partNumber && (
                      <Text style={styles.partItemNumber}>#{item.partNumber}</Text>
                    )}
                    {item.category && (
                      <Text style={styles.partItemCategory}>{item.category}</Text>
                    )}
                  </View>
                  <View style={styles.partItemBadges}>
                    {item.isCommon && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>⭐</Text>
                      </View>
                    )}
                    {item.isTruckStock && (
                      <View style={[styles.badge, styles.truckStockBadge]}>
                        <Text style={styles.badgeText}>🚚</Text>
                      </View>
                    )}
                  </View>
                </View>
                {item._count && item._count.jobMaterials > 0 && (
                  <Text style={styles.partItemUsage}>
                    Used in {item._count.jobMaterials} jobs
                  </Text>
                )}
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyText}>No parts found</Text>
                <TouchableOpacity
                  style={styles.createPartButton}
                  onPress={() => {
                    setShowPartPicker(false);
                    setShowCreatePart(true);
                  }}
                >
                  <Text style={styles.createPartButtonText}>Create New Part</Text>
                </TouchableOpacity>
              </View>
            }
          />
        </View>
      </Modal>

      {/* Create Part Modal */}
      <Modal
        visible={showCreatePart}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowCreatePart(false)}
      >
        <ScrollView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Create New Part</Text>
            <TouchableOpacity onPress={() => setShowCreatePart(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.formSection}>
            <Text style={styles.formLabel}>Name *</Text>
            <TextInput
              style={styles.formInput}
              placeholder="Part name"
              value={newPartData.name}
              onChangeText={(text) => setNewPartData({ ...newPartData, name: text })}
            />
          </View>

          <View style={styles.formSection}>
            <Text style={styles.formLabel}>Category *</Text>
            <TextInput
              style={styles.formInput}
              placeholder="e.g., Wire, Conduit, Fittings"
              value={newPartData.category}
              onChangeText={(text) => setNewPartData({ ...newPartData, category: text })}
            />
          </View>

          <View style={styles.formSection}>
            <Text style={styles.formLabel}>Part Number</Text>
            <TextInput
              style={styles.formInput}
              placeholder="Optional part number"
              value={newPartData.partNumber}
              onChangeText={(text) => setNewPartData({ ...newPartData, partNumber: text })}
            />
          </View>

          <View style={styles.formSection}>
            <Text style={styles.formLabel}>Description</Text>
            <TextInput
              style={[styles.formInput, styles.textArea]}
              placeholder="Part description"
              value={newPartData.description}
              onChangeText={(text) => setNewPartData({ ...newPartData, description: text })}
              multiline
              numberOfLines={3}
            />
          </View>

          <View style={styles.formSection}>
            <Text style={styles.formLabel}>Default Unit</Text>
            <TextInput
              style={styles.formInput}
              placeholder="e.g., each, ft, lb"
              value={newPartData.defaultUnit}
              onChangeText={(text) => setNewPartData({ ...newPartData, defaultUnit: text })}
            />
          </View>

          <View style={styles.formSection}>
            <View style={styles.checkboxRow}>
              <TouchableOpacity
                style={styles.checkbox}
                onPress={() => setNewPartData({ ...newPartData, isCommon: !newPartData.isCommon })}
              >
                <Text style={styles.checkboxText}>
                  {newPartData.isCommon ? '✓' : ''} Mark as Common Part
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.checkboxRow}>
              <TouchableOpacity
                style={styles.checkbox}
                onPress={() => setNewPartData({ ...newPartData, isTruckStock: !newPartData.isTruckStock })}
              >
                <Text style={styles.checkboxText}>
                  {newPartData.isTruckStock ? '✓' : ''} Truck Stock Item
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleCreatePart}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitButtonText}>Create Part</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </Modal>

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
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  createPartButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#34C759',
  },
  createPartButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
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
  selectedPartInfo: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  partInfoText: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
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
    fontWeight: '600',
    color: '#333',
  },
  modalClose: {
    fontSize: 24,
    color: '#666',
  },
  searchContainer: {
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    paddingRight: 40,
  },
  clearButton: {
    position: 'absolute',
    right: 24,
    padding: 8,
  },
  clearButtonText: {
    fontSize: 18,
    color: '#999',
  },
  filtersContainer: {
    backgroundColor: '#fff',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginLeft: 12,
    backgroundColor: '#f0f0f0',
  },
  filterChipActive: {
    backgroundColor: '#007AFF',
  },
  filterChipText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  toggleContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 8,
  },
  toggle: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  toggleActive: {
    backgroundColor: '#007AFF',
  },
  toggleText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  toggleTextActive: {
    color: '#fff',
  },
  sectionHeader: {
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  partItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  partItemContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  partItemInfo: {
    flex: 1,
  },
  partItemName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  partItemNumber: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  partItemCategory: {
    fontSize: 12,
    color: '#999',
    textTransform: 'uppercase',
  },
  partItemBadges: {
    flexDirection: 'row',
    gap: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FF9500',
  },
  truckStockBadge: {
    backgroundColor: '#34C759',
  },
  badgeText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },
  partItemUsage: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginBottom: 16,
  },
  formSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  formLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  formInput: {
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
  checkboxRow: {
    marginBottom: 12,
  },
  checkbox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkboxText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 8,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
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
