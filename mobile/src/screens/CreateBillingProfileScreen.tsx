/**
 * Create/Edit Billing Profile Screen
 * Create or edit a billing profile for a customer
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { billingProfileService, BillingProfile } from '../services/billingProfileService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function CreateBillingProfileScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { customerId, profileId } = (route.params as { customerId: string; profileId?: string }) || {};

  const [loading, setLoading] = useState(false);
  const [isEdit, setIsEdit] = useState(!!profileId);
  const [formData, setFormData] = useState({
    label: '',
    billingName: '',
    billingAddressLine1: '',
    billingAddressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'USA',
    billingEmail: '',
    billingPhone: '',
    isDefault: false,
  });

  useEffect(() => {
    if (profileId) {
      loadBillingProfile();
    }
  }, [profileId]);

  const loadBillingProfile = async () => {
    if (!profileId) return;
    try {
      const profile = await billingProfileService.getBillingProfile(profileId);
      setFormData({
        label: profile.label || '',
        billingName: profile.billingName,
        billingAddressLine1: profile.billingAddressLine1,
        billingAddressLine2: profile.billingAddressLine2 || '',
        city: profile.city,
        state: profile.state,
        postalCode: profile.postalCode,
        country: profile.country || 'USA',
        billingEmail: profile.billingEmail || '',
        billingPhone: profile.billingPhone || '',
        isDefault: profile.isDefault,
      });
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load billing profile');
      navigation.goBack();
    }
  };

  const handleSubmit = async () => {
    // Validation
    if (!formData.billingName.trim()) {
      Alert.alert('Validation Error', 'Billing name is required');
      return;
    }
    if (!formData.billingAddressLine1.trim()) {
      Alert.alert('Validation Error', 'Address line 1 is required');
      return;
    }
    if (!formData.city.trim()) {
      Alert.alert('Validation Error', 'City is required');
      return;
    }
    if (!formData.state.trim()) {
      Alert.alert('Validation Error', 'State is required');
      return;
    }
    if (!formData.postalCode.trim()) {
      Alert.alert('Validation Error', 'Postal code is required');
      return;
    }

    setLoading(true);
    try {
      if (isEdit && profileId) {
        await billingProfileService.updateBillingProfile(profileId, formData);
        Alert.alert('Success', 'Billing profile updated', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else if (customerId) {
        await billingProfileService.createBillingProfile(customerId, formData);
        Alert.alert('Success', 'Billing profile created', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Error', 'Customer ID is required');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to save billing profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.form}>
        <Text style={styles.label}>Label (Optional)</Text>
        <TextInput
          style={styles.input}
          value={formData.label}
          onChangeText={(text) => setFormData({ ...formData, label: text })}
          placeholder="e.g., Main Office, Accounting"
        />

        <Text style={styles.label}>Billing Name *</Text>
        <TextInput
          style={styles.input}
          value={formData.billingName}
          onChangeText={(text) => setFormData({ ...formData, billingName: text })}
          placeholder="Company or person name"
        />

        <Text style={styles.label}>Address Line 1 *</Text>
        <TextInput
          style={styles.input}
          value={formData.billingAddressLine1}
          onChangeText={(text) => setFormData({ ...formData, billingAddressLine1: text })}
          placeholder="Street address"
        />

        <Text style={styles.label}>Address Line 2 (Optional)</Text>
        <TextInput
          style={styles.input}
          value={formData.billingAddressLine2}
          onChangeText={(text) => setFormData({ ...formData, billingAddressLine2: text })}
          placeholder="Suite, unit, etc."
        />

        <View style={styles.row}>
          <View style={styles.halfWidth}>
            <Text style={styles.label}>City *</Text>
            <TextInput
              style={styles.input}
              value={formData.city}
              onChangeText={(text) => setFormData({ ...formData, city: text })}
              placeholder="City"
            />
          </View>
          <View style={styles.halfWidth}>
            <Text style={styles.label}>State *</Text>
            <TextInput
              style={styles.input}
              value={formData.state}
              onChangeText={(text) => setFormData({ ...formData, state: text })}
              placeholder="State"
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.halfWidth}>
            <Text style={styles.label}>Postal Code *</Text>
            <TextInput
              style={styles.input}
              value={formData.postalCode}
              onChangeText={(text) => setFormData({ ...formData, postalCode: text })}
              placeholder="ZIP code"
              keyboardType="numeric"
            />
          </View>
          <View style={styles.halfWidth}>
            <Text style={styles.label}>Country</Text>
            <TextInput
              style={styles.input}
              value={formData.country}
              onChangeText={(text) => setFormData({ ...formData, country: text })}
              placeholder="Country"
            />
          </View>
        </View>

        <Text style={styles.label}>Billing Email (Optional)</Text>
        <TextInput
          style={styles.input}
          value={formData.billingEmail}
          onChangeText={(text) => setFormData({ ...formData, billingEmail: text })}
          placeholder="billing@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Billing Phone (Optional)</Text>
        <TextInput
          style={styles.input}
          value={formData.billingPhone}
          onChangeText={(text) => setFormData({ ...formData, billingPhone: text })}
          placeholder="(555) 123-4567"
          keyboardType="phone-pad"
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Set as Default Billing Profile</Text>
          <Switch
            value={formData.isDefault}
            onValueChange={(value) => setFormData({ ...formData, isDefault: value })}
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
            <Text style={styles.submitButtonText}>
              {isEdit ? 'Update Billing Profile' : 'Create Billing Profile'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  form: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fff',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 8,
  },
  switchLabel: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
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

