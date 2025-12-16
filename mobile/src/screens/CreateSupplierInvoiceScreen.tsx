/**
 * Create Supplier Invoice Screen
 * Create a new supplier invoice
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
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { supplierInvoiceService, CreateSupplierInvoiceData } from '../services/supplierInvoiceService';
import { suppliersService, Supplier } from '../services/suppliersService';
import { purchaseOrdersService, PurchaseOrder } from '../services/purchaseOrdersService';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function CreateSupplierInvoiceScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { supplierId, poId } = (route.params as { supplierId?: string; poId?: string }) || {};

  const [loading, setLoading] = useState(false);
  const [loadingSuppliers, setLoadingSuppliers] = useState(false);
  const [loadingPOs, setLoadingPOs] = useState(false);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [showSupplierPicker, setShowSupplierPicker] = useState(false);
  const [showPOPicker, setShowPOPicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [formData, setFormData] = useState<CreateSupplierInvoiceData>({
    supplierId: supplierId || '',
    poId: poId || undefined,
    invoiceNumber: '',
    amount: 0,
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // Default 30 days from now
  });

  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [dueDate, setDueDate] = useState<Date>(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));

  useEffect(() => {
    loadSuppliers();
    if (supplierId) {
      loadPurchaseOrders(supplierId);
    }
  }, []);

  useEffect(() => {
    if (formData.supplierId) {
      loadPurchaseOrders(formData.supplierId);
    } else {
      setPurchaseOrders([]);
      setSelectedPO(null);
      setFormData({ ...formData, poId: undefined });
    }
  }, [formData.supplierId]);

  const loadSuppliers = async () => {
    try {
      setLoadingSuppliers(true);
      const data = await suppliersService.getSuppliers();
      setSuppliers(data);
      
      // If supplierId was provided, set the selected supplier
      if (supplierId) {
        const supplier = data.find((s) => s.id === supplierId);
        if (supplier) {
          setSelectedSupplier(supplier);
        }
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load suppliers');
    } finally {
      setLoadingSuppliers(false);
    }
  };

  const loadPurchaseOrders = async (supplierId: string) => {
    try {
      setLoadingPOs(true);
      const data = await purchaseOrdersService.getPurchaseOrders({ supplierId });
      setPurchaseOrders(data);
      
      // If poId was provided, set the selected PO
      if (poId) {
        const po = data.find((p) => p.id === poId);
        if (po) {
          setSelectedPO(po);
        }
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load purchase orders');
    } finally {
      setLoadingPOs(false);
    }
  };

  const handleSelectSupplier = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setFormData({ ...formData, supplierId: supplier.id });
    setShowSupplierPicker(false);
    // Clear PO selection when supplier changes
    setSelectedPO(null);
    setFormData((prev) => ({ ...prev, poId: undefined }));
  };

  const handleSelectPO = (po: PurchaseOrder) => {
    setSelectedPO(po);
    setFormData({ ...formData, poId: po.id });
    setShowPOPicker(false);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (selectedDate) {
      setDueDate(selectedDate);
      setFormData({ ...formData, dueDate: selectedDate.toISOString() });
    }
  };

  const formatCurrency = (amount: number): string => {
    return `$${(Number(amount) || 0).toFixed(2)}`;
  };

  const handleSubmit = async () => {
    // Validation
    if (!formData.supplierId) {
      Alert.alert('Error', 'Please select a supplier');
      return;
    }
    if (!formData.invoiceNumber.trim()) {
      Alert.alert('Error', 'Invoice number is required');
      return;
    }
    if (!formData.amount || formData.amount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    if (!formData.dueDate) {
      Alert.alert('Error', 'Please select a due date');
      return;
    }

    setLoading(true);
    try {
      const invoice = await supplierInvoiceService.createSupplierInvoice(formData);
      Alert.alert('Success', 'Supplier invoice created successfully', [
        {
          text: 'OK',
          onPress: () => navigation.navigate('SupplierInvoiceDetail', { invoiceId: invoice.id }),
        },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to create supplier invoice');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        <View style={styles.section}>
          <Text style={styles.label}>Supplier *</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowSupplierPicker(true)}
          >
            <Text style={selectedSupplier ? styles.pickerButtonText : styles.pickerButtonPlaceholder}>
              {selectedSupplier ? selectedSupplier.name : 'Select Supplier'}
            </Text>
            <Text style={styles.pickerButtonArrow}>▼</Text>
          </TouchableOpacity>
        </View>

        {formData.supplierId && (
          <View style={styles.section}>
            <Text style={styles.label}>Purchase Order (Optional)</Text>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => setShowPOPicker(true)}
              disabled={!formData.supplierId}
            >
              <Text style={selectedPO ? styles.pickerButtonText : styles.pickerButtonPlaceholder}>
                {selectedPO ? selectedPO.poNumber : 'Select Purchase Order (Optional)'}
              </Text>
              <Text style={styles.pickerButtonArrow}>▼</Text>
            </TouchableOpacity>
            {selectedPO && (
              <View style={styles.poInfo}>
                <Text style={styles.poInfoText}>
                  PO Status: {selectedPO.status} | 
                  {selectedPO.totalCost !== undefined && selectedPO.totalCost !== null && ` Total: ${formatCurrency(Number(selectedPO.totalCost))}`}
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.label}>Invoice Number *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter invoice number"
            value={formData.invoiceNumber}
            onChangeText={(text) => setFormData({ ...formData, invoiceNumber: text })}
            autoCapitalize="characters"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Amount *</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            value={formData.amount > 0 ? formData.amount.toString() : ''}
            onChangeText={(text) => {
              const num = parseFloat(text) || 0;
              setFormData({ ...formData, amount: num });
            }}
            keyboardType="decimal-pad"
          />
          {formData.amount > 0 && (
            <Text style={styles.amountDisplay}>{formatCurrency(formData.amount)}</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Due Date *</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.pickerButtonText}>
              {dueDate.toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </Text>
            <Text style={styles.pickerButtonArrow}>📅</Text>
          </TouchableOpacity>
          {Platform.OS === 'ios' && showDatePicker && (
            <DateTimePicker
              value={dueDate}
              mode="date"
              display="default"
              onChange={handleDateChange}
              minimumDate={new Date()}
            />
          )}
          {Platform.OS === 'android' && showDatePicker && (
            <DateTimePicker
              value={dueDate}
              mode="date"
              display="default"
              onChange={handleDateChange}
              minimumDate={new Date()}
            />
          )}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitButtonText}>Create Supplier Invoice</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Supplier Picker Modal */}
      <Modal
        visible={showSupplierPicker}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSupplierPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Supplier</Text>
              <TouchableOpacity
                onPress={() => setShowSupplierPicker(false)}
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
            {loadingSuppliers ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color="#007AFF" />
              </View>
            ) : (
              <FlatList
                data={suppliers}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.modalItem}
                    onPress={() => handleSelectSupplier(item)}
                  >
                    <Text style={styles.modalItemText}>{item.name}</Text>
                    {item.contactEmail && (
                      <Text style={styles.modalItemSubtext}>{item.contactEmail}</Text>
                    )}
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={styles.empty}>
                    <Text style={styles.emptyText}>No suppliers found</Text>
                  </View>
                }
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Purchase Order Picker Modal */}
      <Modal
        visible={showPOPicker}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPOPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Purchase Order (Optional)</Text>
              <TouchableOpacity
                onPress={() => setShowPOPicker(false)}
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.modalItem}
              onPress={() => {
                setSelectedPO(null);
                setFormData({ ...formData, poId: undefined });
                setShowPOPicker(false);
              }}
            >
              <Text style={[styles.modalItemText, styles.clearOption]}>None (No PO)</Text>
            </TouchableOpacity>
            {loadingPOs ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color="#007AFF" />
              </View>
            ) : (
              <FlatList
                data={purchaseOrders}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.modalItem}
                    onPress={() => handleSelectPO(item)}
                  >
                    <Text style={styles.modalItemText}>{item.poNumber}</Text>
                    <Text style={styles.modalItemSubtext}>
                      Status: {item.status}
                      {item.totalCost !== undefined && item.totalCost !== null && ` | ${formatCurrency(Number(item.totalCost))}`}
                    </Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={styles.empty}>
                    <Text style={styles.emptyText}>No purchase orders found for this supplier</Text>
                  </View>
                }
              />
            )}
          </View>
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
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  pickerButton: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  pickerButtonText: {
    fontSize: 16,
    color: '#333',
  },
  pickerButtonPlaceholder: {
    fontSize: 16,
    color: '#999',
  },
  pickerButtonArrow: {
    fontSize: 12,
    color: '#666',
  },
  amountDisplay: {
    marginTop: 8,
    fontSize: 18,
    fontWeight: '600',
    color: '#007AFF',
  },
  poInfo: {
    marginTop: 8,
    padding: 8,
    backgroundColor: '#E3F2FD',
    borderRadius: 4,
  },
  poInfoText: {
    fontSize: 14,
    color: '#1976D2',
  },
  actions: {
    padding: 20,
    paddingBottom: 40,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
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
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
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
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalCloseButtonText: {
    fontSize: 24,
    color: '#666',
  },
  modalItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalItemText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  modalItemSubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  clearOption: {
    color: '#007AFF',
    fontStyle: 'italic',
  },
  center: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
});

