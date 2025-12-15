/**
 * Create Purchase Order Screen
 * Create a PO from supplier parts catalog
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  TextInput,
  FlatList,
  Modal,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { purchaseOrdersService, PurchaseOrderLineItem } from '../services/purchaseOrdersService';
import { supplierPartsService } from '../services/supplierPartsService';
import { suppliersService } from '../services/suppliersService';
import { SupplierPart, Supplier } from '../types';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface POLineItem extends PurchaseOrderLineItem {
  supplierPartId?: string;
  supplierSku?: string;
  partName?: string;
  unit?: string;
}

export default function CreatePurchaseOrderScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { supplierId, jobId, preSelectedPartId, poId } = route.params as { 
    supplierId?: string; 
    jobId?: string; 
    preSelectedPartId?: string;
    poId?: string;
  };
  
  const isEditMode = !!poId;

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [supplierParts, setSupplierParts] = useState<SupplierPart[]>([]);
  const [lineItems, setLineItems] = useState<POLineItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingParts, setLoadingParts] = useState(true);
  const [showPartPicker, setShowPartPicker] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expectedDate, setExpectedDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [loadingPO, setLoadingPO] = useState(false);

  useEffect(() => {
    if (poId) {
      loadPurchaseOrder();
    } else if (supplierId) {
      loadSupplier();
      loadSupplierParts();
    }
  }, [poId, supplierId]);

  const loadPurchaseOrder = async () => {
    if (!poId) return;
    
    setLoadingPO(true);
    try {
      const po = await purchaseOrdersService.getPurchaseOrder(poId);
      
      // Set supplier and load parts
      if (po.supplier) {
        setSupplier(po.supplier);
        await loadSupplierPartsForSupplier(po.supplier.id);
      }
      
      // Set expected date
      if (po.expectedAt) {
        setExpectedDate(new Date(po.expectedAt));
      }
      
      // Load line items from jobMaterials
      if (po.jobMaterials && po.jobMaterials.length > 0) {
        const items: POLineItem[] = po.jobMaterials.map((material: any) => ({
          partId: material.partId,
          quantity: material.quantity || 1,
          unitCost: material.unitCost ? parseFloat(material.unitCost.toString()) : undefined,
          notes: material.notes || '',
          partName: material.part?.name,
          unit: material.unit || material.part?.defaultUnit,
        }));
        setLineItems(items);
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load purchase order');
      navigation.goBack();
    } finally {
      setLoadingPO(false);
    }
  };

  const loadSupplierPartsForSupplier = async (supplierIdToLoad: string) => {
    try {
      setLoadingParts(true);
      const data = await supplierPartsService.getSupplierParts({ supplierId: supplierIdToLoad });
      setSupplierParts(data.filter((sp) => sp.isActive));
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load parts');
    } finally {
      setLoadingParts(false);
    }
  };

  // Auto-add pre-selected part if provided
  useEffect(() => {
    if (preSelectedPartId && supplierParts.length > 0) {
      const part = supplierParts.find((sp) => sp.partId === preSelectedPartId);
      if (part && !lineItems.find((item) => item.partId === part.partId)) {
        const newItem: POLineItem = {
          partId: part.partId,
          supplierPartId: part.id,
          supplierSku: part.supplierSku,
          partName: part.part?.name,
          quantity: 1,
          unit: part.part?.defaultUnit || 'each',
          unitCost: part.lastCost ? parseFloat(part.lastCost.toString()) : undefined,
          notes: '',
        };
        setLineItems([...lineItems, newItem]);
      }
    }
  }, [supplierParts, preSelectedPartId]);

  const loadSupplier = async () => {
    if (!supplierId) return;
    try {
      const data = await suppliersService.getSupplier(supplierId);
      setSupplier(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load supplier');
    }
  };

  const loadSupplierParts = async () => {
    if (!supplierId) return;
    try {
      setLoadingParts(true);
      const data = await supplierPartsService.getSupplierParts({ supplierId });
      setSupplierParts(data.filter((sp) => sp.isActive));
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load parts');
    } finally {
      setLoadingParts(false);
    }
  };

  const addPartToPO = (supplierPart: SupplierPart) => {
    const existingItem = lineItems.find((item) => item.partId === supplierPart.partId);
    
    if (existingItem) {
      // Update quantity
      setLineItems(
        lineItems.map((item) =>
          item.partId === supplierPart.partId
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
    } else {
      // Add new item
      const newItem: POLineItem = {
        partId: supplierPart.partId,
        supplierPartId: supplierPart.id,
        supplierSku: supplierPart.supplierSku,
        partName: supplierPart.part?.name,
        quantity: 1,
        unit: supplierPart.part?.defaultUnit || 'each',
        unitCost: supplierPart.lastCost ? parseFloat(supplierPart.lastCost.toString()) : undefined,
        notes: '',
      };
      setLineItems([...lineItems, newItem]);
    }
    setShowPartPicker(false);
    setSearchQuery('');
  };

  const updateLineItem = (partId: string, updates: Partial<POLineItem>) => {
    setLineItems(
      lineItems.map((item) =>
        item.partId === partId ? { ...item, ...updates } : item
      )
    );
  };

  const removeLineItem = (partId: string) => {
    setLineItems(lineItems.filter((item) => item.partId !== partId));
  };

  const calculateTotal = () => {
    return lineItems.reduce((sum, item) => {
      const cost = item.unitCost || 0;
      return sum + cost * item.quantity;
    }, 0);
  };

  const handleCreatePO = async () => {
    if (isEditMode) {
      await handleUpdatePO();
      return;
    }

    if (!supplierId) {
      Alert.alert('Error', 'Supplier is required');
      return;
    }

    if (lineItems.length === 0) {
      Alert.alert('Error', 'Please add at least one item to the purchase order');
      return;
    }

    setLoading(true);
    try {
      const poData = {
        supplierId,
        jobId: jobId || undefined,
        expectedAt: expectedDate ? expectedDate.toISOString() : undefined,
        lineItems: lineItems.map((item) => ({
          partId: item.partId,
          quantity: item.quantity,
          unitCost: item.unitCost,
          notes: item.notes,
        })),
      };

      const po = await purchaseOrdersService.createPurchaseOrder(poData);
      
      Alert.alert('Success', 'Purchase order created successfully', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || 'Failed to create purchase order'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePO = async () => {
    if (!poId) return;

    if (lineItems.length === 0) {
      Alert.alert('Error', 'Please add at least one item to the purchase order');
      return;
    }

    setLoading(true);
    try {
      const updateData: any = {
        expectedAt: expectedDate ? expectedDate.toISOString() : null,
      };

      // Note: Line items are managed through jobMaterials, so we update the PO
      // and the materials will need to be updated separately if needed
      // For now, we'll just update the PO metadata
      const po = await purchaseOrdersService.updatePurchaseOrder(poId, updateData);
      
      Alert.alert('Success', 'Purchase order updated successfully', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || 'Failed to update purchase order'
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredParts = supplierParts.filter((sp) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      sp.part?.name.toLowerCase().includes(query) ||
      sp.supplierSku.toLowerCase().includes(query) ||
      sp.part?.partNumber?.toLowerCase().includes(query)
    );
  });

  const formatCurrency = (amount?: number) => {
    if (!amount) return 'N/A';
    return `$${amount.toFixed(2)}`;
  };

  if (loadingPO) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading purchase order...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {supplier && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Supplier</Text>
            <Text style={styles.text}>{supplier.name}</Text>
            {isEditMode && (
              <Text style={styles.editModeText}>Editing Purchase Order</Text>
            )}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Expected Delivery Date</Text>
          <TouchableOpacity
            style={styles.datePicker}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.datePickerText}>
              {expectedDate
                ? expectedDate.toLocaleDateString()
                : 'Select date (optional)'}
            </Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={expectedDate || new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(event, selectedDate) => {
                if (Platform.OS === 'android') {
                  setShowDatePicker(false);
                }
                if (selectedDate) {
                  setExpectedDate(selectedDate);
                }
                if (Platform.OS === 'ios') {
                  // Keep picker open on iOS
                }
              }}
              minimumDate={new Date()}
            />
          )}
          {Platform.OS === 'ios' && showDatePicker && (
            <TouchableOpacity
              style={styles.doneButton}
              onPress={() => setShowDatePicker(false)}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Line Items</Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowPartPicker(true)}
            >
              <Text style={styles.addButtonText}>+ Add Part</Text>
            </TouchableOpacity>
          </View>

          {lineItems.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No items added</Text>
              <Text style={styles.emptySubtext}>
                Tap "+ Add Part" to add items from the supplier catalog
              </Text>
            </View>
          ) : (
            <View>
              {lineItems.map((item, index) => (
                <View key={item.partId} style={styles.lineItem}>
                  <View style={styles.lineItemHeader}>
                    <View style={styles.lineItemInfo}>
                      <Text style={styles.lineItemName}>{item.partName || 'Unknown Part'}</Text>
                      {item.supplierSku && (
                        <Text style={styles.lineItemSku}>SKU: {item.supplierSku}</Text>
                      )}
                    </View>
                    <TouchableOpacity
                      style={styles.removeButton}
                      onPress={() => removeLineItem(item.partId)}
                    >
                      <Text style={styles.removeButtonText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.lineItemFields}>
                    <View style={styles.field}>
                      <Text style={styles.fieldLabel}>Quantity</Text>
                      <TextInput
                        style={styles.fieldInput}
                        value={item.quantity.toString()}
                        onChangeText={(text) => {
                          const qty = parseFloat(text) || 0;
                          updateLineItem(item.partId, { quantity: qty });
                        }}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={styles.field}>
                      <Text style={styles.fieldLabel}>Unit</Text>
                      <TextInput
                        style={styles.fieldInput}
                        value={item.unit || ''}
                        onChangeText={(text) => updateLineItem(item.partId, { unit: text })}
                        placeholder="each"
                      />
                    </View>
                    <View style={styles.field}>
                      <Text style={styles.fieldLabel}>Unit Cost</Text>
                      <TextInput
                        style={styles.fieldInput}
                        value={item.unitCost?.toString() || ''}
                        onChangeText={(text) => {
                          const cost = text ? parseFloat(text) : undefined;
                          updateLineItem(item.partId, { unitCost: cost });
                        }}
                        keyboardType="numeric"
                        placeholder="0.00"
                      />
                    </View>
                  </View>
                  <View style={styles.lineItemTotal}>
                    <Text style={styles.lineItemTotalLabel}>Line Total:</Text>
                    <Text style={styles.lineItemTotalValue}>
                      {formatCurrency((item.unitCost || 0) * item.quantity)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {lineItems.length > 0 && (
          <View style={styles.totalSection}>
            <Text style={styles.totalLabel}>Total Cost:</Text>
            <Text style={styles.totalValue}>{formatCurrency(calculateTotal())}</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.createButton, loading && styles.createButtonDisabled]}
          onPress={handleCreatePO}
          disabled={loading || lineItems.length === 0}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.createButtonText}>Create Purchase Order</Text>
          )}
        </TouchableOpacity>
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
              placeholder="Search parts by name or SKU..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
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

          {loadingParts ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#007AFF" />
            </View>
          ) : (
            <FlatList
              data={filteredParts}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.partItem}
                  onPress={() => addPartToPO(item)}
                >
                  <View style={styles.partItemInfo}>
                    <Text style={styles.partItemName}>{item.part?.name || 'Unknown'}</Text>
                    <Text style={styles.partItemSku}>SKU: {item.supplierSku}</Text>
                    {item.part?.category && (
                      <Text style={styles.partItemCategory}>{item.part.category}</Text>
                    )}
                  </View>
                  <View style={styles.partItemPrice}>
                    {item.lastCost ? (
                      <Text style={styles.partItemPriceText}>
                        {formatCurrency(parseFloat(item.lastCost.toString()))}
                      </Text>
                    ) : (
                      <Text style={styles.partItemPriceUnavailable}>No price</Text>
                    )}
                  </View>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.empty}>
                  <Text style={styles.emptyText}>No parts found</Text>
                </View>
              }
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollView: {
    flex: 1,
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
    marginBottom: 16,
  },
  text: {
    fontSize: 16,
    color: '#666',
  },
  datePicker: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 16,
  },
  datePickerText: {
    fontSize: 16,
    color: '#333',
  },
  doneButton: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  addButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  lineItem: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  lineItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  lineItemInfo: {
    flex: 1,
  },
  lineItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  lineItemSku: {
    fontSize: 14,
    color: '#666',
  },
  removeButton: {
    padding: 8,
  },
  removeButtonText: {
    fontSize: 20,
    color: '#FF3B30',
  },
  lineItemFields: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  field: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  fieldInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    padding: 8,
    fontSize: 14,
  },
  lineItemTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  lineItemTotalLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  lineItemTotalValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  totalSection: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 12,
    borderTopWidth: 2,
    borderTopColor: '#007AFF',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  totalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  footer: {
    backgroundColor: '#fff',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  createButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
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
    fontWeight: '600',
    color: '#333',
  },
  modalClose: {
    fontSize: 24,
    color: '#666',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  clearButton: {
    marginLeft: 8,
    padding: 8,
  },
  clearButtonText: {
    fontSize: 18,
    color: '#666',
  },
  partItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  partItemInfo: {
    flex: 1,
  },
  partItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  partItemSku: {
    fontSize: 14,
    color: '#007AFF',
    marginBottom: 4,
  },
  partItemCategory: {
    fontSize: 14,
    color: '#666',
  },
  partItemPrice: {
    alignItems: 'flex-end',
  },
  partItemPriceText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#34C759',
  },
  partItemPriceUnavailable: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  editModeText: {
    fontSize: 12,
    color: '#007AFF',
    marginTop: 4,
    fontStyle: 'italic',
  },
});

