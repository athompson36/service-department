/**
 * Customer Intake Form Screen
 * Complete intake form for new customer and job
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
import { intakeService, IntakeFormData } from '../services/intakeService';
import { customerService } from '../services/customerService';
import { Customer } from '../types';

export default function IntakeFormScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute();
  const { customerId: preSelectedCustomerId } = (route.params as { customerId?: string }) || {};

  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [useSameAddress, setUseSameAddress] = useState(true);

  const [formData, setFormData] = useState<IntakeFormData>({
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    jobSiteAddressLine1: '',
    jobSiteAddressLine2: '',
    jobSiteCity: '',
    jobSiteState: '',
    jobSitePostalCode: '',
    jobSiteCountry: 'USA',
    billingName: '',
    billingAddressLine1: '',
    billingAddressLine2: '',
    billingCity: '',
    billingState: '',
    billingPostalCode: '',
    billingCountry: 'USA',
    billingEmail: '',
    billingPhone: '',
    notes: '',
  });

  useEffect(() => {
    loadCustomers();
  }, []);

  useEffect(() => {
    if (preSelectedCustomerId && customers.length > 0) {
      const customer = customers.find(c => c.id === preSelectedCustomerId);
      if (customer) {
        setSelectedCustomer(customer);
        setFormData({
          ...formData,
          customerId: customer.id,
          contactName: customer.name,
          contactPhone: customer.phone || '',
          contactEmail: customer.primaryEmail || '',
        });
      }
    }
  }, [preSelectedCustomerId, customers]);

  useEffect(() => {
    if (useSameAddress) {
      setFormData({
        ...formData,
        billingName: formData.contactName,
        billingAddressLine1: formData.jobSiteAddressLine1,
        billingAddressLine2: formData.jobSiteAddressLine2,
        billingCity: formData.jobSiteCity,
        billingState: formData.jobSiteState,
        billingPostalCode: formData.jobSitePostalCode,
        billingCountry: formData.jobSiteCountry,
        billingEmail: formData.contactEmail,
        billingPhone: formData.contactPhone,
      });
    }
  }, [useSameAddress, formData.contactName, formData.jobSiteAddressLine1, formData.jobSiteCity, formData.jobSiteState, formData.jobSitePostalCode, formData.contactEmail, formData.contactPhone]);

  const loadCustomers = async () => {
    try {
      const data = await customerService.getCustomers();
      setCustomers(data);
    } catch (error: any) {
      console.error('Failed to load customers:', error);
    }
  };

  const handleSubmit = async () => {
    // Validation
    if (!formData.contactName || !formData.contactPhone) {
      Alert.alert('Error', 'Contact name and phone are required');
      return;
    }

    if (!formData.jobSiteAddressLine1 || !formData.jobSiteCity || !formData.jobSiteState || !formData.jobSitePostalCode) {
      Alert.alert('Error', 'Job site address is required');
      return;
    }

    if (!formData.billingName || !formData.billingAddressLine1 || !formData.billingCity || !formData.billingState || !formData.billingPostalCode) {
      Alert.alert('Error', 'Billing address is required');
      return;
    }

    setLoading(true);
    try {
      const result = await intakeService.submitIntake(formData);
      Alert.alert(
        'Success',
        `Intake submitted successfully!\n\nJob: ${result.job.jobNumber}\nCustomer: ${result.customer.name}`,
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('JobDetail', { jobId: result.job.id }),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || 'Failed to submit intake'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Customer Selection</Text>
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setShowCustomerPicker(true)}
        >
          <Text style={selectedCustomer ? styles.pickerText : styles.pickerPlaceholder}>
            {selectedCustomer ? selectedCustomer.name : 'New Customer (will be created)'}
          </Text>
        </TouchableOpacity>
        {selectedCustomer && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setSelectedCustomer(null);
              setFormData({ ...formData, customerId: undefined });
            }}
          >
            <Text style={styles.clearButtonText}>Clear Selection</Text>
          </TouchableOpacity>
        )}
      </View>

      {showCustomerPicker && (
        <View style={styles.pickerModal}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Select Customer</Text>
            <TouchableOpacity onPress={() => setShowCustomerPicker(false)}>
              <Text style={styles.pickerClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.pickerList}>
            <TouchableOpacity
              style={styles.pickerItem}
              onPress={() => {
                setSelectedCustomer(null);
                setFormData({ ...formData, customerId: undefined });
                setShowCustomerPicker(false);
              }}
            >
              <Text style={styles.pickerItemName}>New Customer</Text>
            </TouchableOpacity>
            {customers.map((customer) => (
              <TouchableOpacity
                key={customer.id}
                style={styles.pickerItem}
                onPress={() => {
                  setSelectedCustomer(customer);
                  setFormData({
                    ...formData,
                    customerId: customer.id,
                    contactName: customer.name,
                    contactPhone: customer.phone || '',
                    contactEmail: customer.primaryEmail || '',
                  });
                  setShowCustomerPicker(false);
                }}
              >
                <Text style={styles.pickerItemName}>{customer.name}</Text>
                {customer.phone && (
                  <Text style={styles.pickerItemDetail}>{customer.phone}</Text>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Information</Text>
        <TextInput
          style={styles.input}
          placeholder="Contact Name *"
          value={formData.contactName}
          onChangeText={(text) => setFormData({ ...formData, contactName: text })}
        />
        <TextInput
          style={styles.input}
          placeholder="Contact Phone *"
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
        <Text style={styles.sectionTitle}>Job Site Address *</Text>
        <TextInput
          style={styles.input}
          placeholder="Address Line 1 *"
          value={formData.jobSiteAddressLine1}
          onChangeText={(text) => setFormData({ ...formData, jobSiteAddressLine1: text })}
        />
        <TextInput
          style={styles.input}
          placeholder="Address Line 2"
          value={formData.jobSiteAddressLine2}
          onChangeText={(text) => setFormData({ ...formData, jobSiteAddressLine2: text })}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="City *"
            value={formData.jobSiteCity}
            onChangeText={(text) => setFormData({ ...formData, jobSiteCity: text })}
          />
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="State *"
            value={formData.jobSiteState}
            onChangeText={(text) => setFormData({ ...formData, jobSiteState: text })}
            maxLength={2}
            autoCapitalize="characters"
          />
        </View>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="ZIP Code *"
            value={formData.jobSitePostalCode}
            onChangeText={(text) => setFormData({ ...formData, jobSitePostalCode: text })}
            keyboardType="numeric"
          />
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="Country"
            value={formData.jobSiteCountry}
            onChangeText={(text) => setFormData({ ...formData, jobSiteCountry: text })}
          />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.switchRow}>
          <Text style={styles.switchText}>Use same address for billing</Text>
          <TouchableOpacity
            style={[styles.switch, useSameAddress && styles.switchActive]}
            onPress={() => setUseSameAddress(!useSameAddress)}
          >
            <Text style={styles.switchText}>{useSameAddress ? '✓' : ''}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {!useSameAddress && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Billing Address *</Text>
          <TextInput
            style={styles.input}
            placeholder="Billing Name *"
            value={formData.billingName}
            onChangeText={(text) => setFormData({ ...formData, billingName: text })}
          />
          <TextInput
            style={styles.input}
            placeholder="Billing Address Line 1 *"
            value={formData.billingAddressLine1}
            onChangeText={(text) => setFormData({ ...formData, billingAddressLine1: text })}
          />
          <TextInput
            style={styles.input}
            placeholder="Billing Address Line 2"
            value={formData.billingAddressLine2}
            onChangeText={(text) => setFormData({ ...formData, billingAddressLine2: text })}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.halfInput]}
              placeholder="City *"
              value={formData.billingCity}
              onChangeText={(text) => setFormData({ ...formData, billingCity: text })}
            />
            <TextInput
              style={[styles.input, styles.halfInput]}
              placeholder="State *"
              value={formData.billingState}
              onChangeText={(text) => setFormData({ ...formData, billingState: text })}
              maxLength={2}
              autoCapitalize="characters"
            />
          </View>
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.halfInput]}
              placeholder="ZIP Code *"
              value={formData.billingPostalCode}
              onChangeText={(text) => setFormData({ ...formData, billingPostalCode: text })}
              keyboardType="numeric"
            />
            <TextInput
              style={[styles.input, styles.halfInput]}
              placeholder="Country"
              value={formData.billingCountry}
              onChangeText={(text) => setFormData({ ...formData, billingCountry: text })}
            />
          </View>
          <TextInput
            style={styles.input}
            placeholder="Billing Email"
            value={formData.billingEmail}
            onChangeText={(text) => setFormData({ ...formData, billingEmail: text })}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            placeholder="Billing Phone"
            value={formData.billingPhone}
            onChangeText={(text) => setFormData({ ...formData, billingPhone: text })}
            keyboardType="phone-pad"
          />
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notes</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Additional notes..."
          value={formData.notes}
          onChangeText={(text) => setFormData({ ...formData, notes: text })}
          multiline
          numberOfLines={4}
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
          <Text style={styles.submitButtonText}>Submit Intake</Text>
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  picker: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  pickerText: {
    fontSize: 16,
    color: '#333',
  },
  pickerPlaceholder: {
    fontSize: 16,
    color: '#999',
  },
  clearButton: {
    alignSelf: 'flex-start',
    padding: 8,
  },
  clearButtonText: {
    fontSize: 14,
    color: '#007AFF',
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
  pickerItemDetail: {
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
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switch: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ddd',
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchActive: {
    backgroundColor: '#34C759',
  },
  switchText: {
    fontSize: 16,
    color: '#333',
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


