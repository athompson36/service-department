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
  Image,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { billingProfileService, BillingProfile } from '../services/billingProfileService';
import { transcriptionService, BusinessCardData } from '../services/transcriptionService';
import * as ImagePicker from 'expo-image-picker';
import { fileService } from '../services/fileService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function CreateBillingProfileScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { customerId, profileId } = (route.params as { customerId: string; profileId?: string }) || {};

  const [loading, setLoading] = useState(false);
  const [isEdit, setIsEdit] = useState(!!profileId);
  const [businessCardImage, setBusinessCardImage] = useState<string | null>(null);
  const [extractingOCR, setExtractingOCR] = useState(false);
  const [ocrData, setOcrData] = useState<BusinessCardData | null>(null);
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

  useEffect(() => {
    // Request camera permissions on mount
    (async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        // Permission not granted, but we can still use library
      }
    })();
  }, []);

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
      if (profile.businessCardImageUrl) {
        setBusinessCardImage(profile.businessCardImageUrl);
      }
      if (profile.ocrJson) {
        setOcrData(profile.ocrJson as BusinessCardData);
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load billing profile');
      navigation.goBack();
    }
  };

  const handlePickBusinessCard = async () => {
    Alert.alert(
      'Select Business Card',
      'Choose how you want to add a business card',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Take Photo',
          onPress: async () => {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
              Alert.alert('Permission Required', 'Camera permission is required to take photos');
              return;
            }

            const result = await ImagePicker.launchCameraAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              quality: 0.8,
              allowsEditing: true,
              aspect: [4, 3],
            });

            if (!result.canceled && result.assets[0]) {
              setBusinessCardImage(result.assets[0].uri);
              await extractBusinessCardData(result.assets[0].uri);
            }
          },
        },
        {
          text: 'Choose from Library',
          onPress: async () => {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
              Alert.alert('Permission Required', 'Photo library permission is required');
              return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              quality: 0.8,
              allowsEditing: true,
              aspect: [4, 3],
            });

            if (!result.canceled && result.assets[0]) {
              setBusinessCardImage(result.assets[0].uri);
              await extractBusinessCardData(result.assets[0].uri);
            }
          },
        },
      ]
    );
  };

  const extractBusinessCardData = async (imageUri: string) => {
    setExtractingOCR(true);
    try {
      const data = await transcriptionService.extractBusinessCardData(imageUri);
      setOcrData(data);
      
      // Populate form fields with extracted data
      if (data.company || data.name) {
        setFormData(prev => ({
          ...prev,
          billingName: data.company || data.name || prev.billingName,
        }));
      }
      if (data.email) {
        setFormData(prev => ({ ...prev, billingEmail: data.email || prev.billingEmail }));
      }
      if (data.phone || data.mobile) {
        setFormData(prev => ({ ...prev, billingPhone: data.phone || data.mobile || prev.billingPhone }));
      }
      if (data.address) {
        // Try to parse address (simple parsing)
        const addressParts = data.address.split(',').map(s => s.trim());
        if (addressParts.length >= 3) {
          setFormData(prev => ({
            ...prev,
            billingAddressLine1: addressParts[0] || prev.billingAddressLine1,
            city: addressParts[addressParts.length - 2] || prev.city,
            state: addressParts[addressParts.length - 1].split(' ')[0] || prev.state,
            postalCode: addressParts[addressParts.length - 1].split(' ')[1] || prev.postalCode,
          }));
        } else {
          setFormData(prev => ({
            ...prev,
            billingAddressLine1: data.address || prev.billingAddressLine1,
          }));
        }
      }

      Alert.alert('Success', 'Business card data extracted! Please review and edit the fields below.');
    } catch (error: any) {
      Alert.alert(
        'OCR Error',
        error.response?.data?.error?.message || 'Failed to extract business card data. You can still fill in the form manually.'
      );
    } finally {
      setExtractingOCR(false);
    }
  };

  const handleRemoveBusinessCard = () => {
    Alert.alert(
      'Remove Business Card',
      'Are you sure you want to remove the business card image?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            setBusinessCardImage(null);
            setOcrData(null);
          },
        },
      ]
    );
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
      let businessCardImageUrl: string | undefined;
      
      // Upload business card image if new one was selected
      if (businessCardImage && !businessCardImage.startsWith('http')) {
        // It's a local file, need to upload it
        // For now, we'll note that the image should be uploaded via the backend
        // The backend will handle the image URL when creating/updating
        // In a real implementation, you'd upload to a file service first
        Alert.alert('Note', 'Business card image upload will be handled by the backend');
      }

      const submitData = {
        ...formData,
        // Include OCR data if available
        ...(ocrData && { ocrJson: ocrData }),
      };

      if (isEdit && profileId) {
        await billingProfileService.updateBillingProfile(profileId, submitData);
        Alert.alert('Success', 'Billing profile updated', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else if (customerId) {
        await billingProfileService.createBillingProfile(customerId, submitData);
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
        {/* Business Card OCR Section */}
        <View style={styles.businessCardSection}>
          <Text style={styles.sectionTitle}>Business Card</Text>
          <Text style={styles.sectionSubtitle}>
            Take a photo or select a business card image to automatically fill in the form
          </Text>
          
          {businessCardImage ? (
            <View style={styles.businessCardPreview}>
              <Image source={{ uri: businessCardImage }} style={styles.businessCardImage} />
              <View style={styles.businessCardActions}>
                <TouchableOpacity
                  style={styles.businessCardButton}
                  onPress={handlePickBusinessCard}
                >
                  <Text style={styles.businessCardButtonText}>Replace</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.businessCardButton, styles.removeButton]}
                  onPress={handleRemoveBusinessCard}
                >
                  <Text style={[styles.businessCardButtonText, styles.removeButtonText]}>Remove</Text>
                </TouchableOpacity>
              </View>
              {ocrData && (
                <View style={styles.ocrDataBadge}>
                  <Text style={styles.ocrDataText}>✓ Data extracted from card</Text>
                </View>
              )}
            </View>
          ) : (
            <TouchableOpacity
              style={styles.addBusinessCardButton}
              onPress={handlePickBusinessCard}
              disabled={extractingOCR}
            >
              {extractingOCR ? (
                <ActivityIndicator color="#007AFF" />
              ) : (
                <>
                  <Text style={styles.addBusinessCardIcon}>📇</Text>
                  <Text style={styles.addBusinessCardText}>Add Business Card</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {extractingOCR && (
            <View style={styles.extractingContainer}>
              <ActivityIndicator size="small" color="#007AFF" />
              <Text style={styles.extractingText}>Extracting data from business card...</Text>
            </View>
          )}
        </View>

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
  businessCardSection: {
    marginBottom: 24,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  addBusinessCardButton: {
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f9f9f9',
  },
  addBusinessCardIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  addBusinessCardText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
  },
  businessCardPreview: {
    marginTop: 12,
  },
  businessCardImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    resizeMode: 'contain',
    marginBottom: 12,
  },
  businessCardActions: {
    flexDirection: 'row',
    gap: 12,
  },
  businessCardButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  businessCardButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  removeButton: {
    backgroundColor: '#FF3B30',
  },
  removeButtonText: {
    color: '#fff',
  },
  ocrDataBadge: {
    marginTop: 12,
    padding: 8,
    backgroundColor: '#E8F5E9',
    borderRadius: 6,
    alignItems: 'center',
  },
  ocrDataText: {
    fontSize: 12,
    color: '#2E7D32',
    fontWeight: '500',
  },
  extractingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
  },
  extractingText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#666',
  },
});

