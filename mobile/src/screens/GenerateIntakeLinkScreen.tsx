/**
 * Generate Intake Link Screen
 * Generate and send intake link to customer via SMS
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
  Share,
  Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { Linking } from 'react-native';
import { intakeService } from '../services/intakeService';
import { customerService } from '../services/customerService';
import { smsService } from '../services/smsService';
import { Customer } from '../types';

export default function GenerateIntakeLinkScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { customerId: preSelectedCustomerId } = (route.params as { customerId?: string }) || {};

  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [intakeLink, setIntakeLink] = useState<string | null>(null);
  const [smsText, setSmsText] = useState<string | null>(null);
  const [sendingSMS, setSendingSMS] = useState(false);
  const [smsConfigured, setSmsConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    loadCustomers();
    checkSMSStatus();
  }, []);

  const checkSMSStatus = async () => {
    try {
      const status = await smsService.checkSMSStatus();
      setSmsConfigured(status.configured);
    } catch (error) {
      setSmsConfigured(false);
    }
  };

  useEffect(() => {
    if (preSelectedCustomerId && customers.length > 0) {
      const customer = customers.find(c => c.id === preSelectedCustomerId);
      if (customer) {
        setSelectedCustomer(customer);
        setPhoneNumber(customer.phone || '');
      }
    }
  }, [preSelectedCustomerId, customers]);

  const loadCustomers = async () => {
    try {
      const data = await customerService.getCustomers();
      setCustomers(data);
    } catch (error: any) {
      console.error('Failed to load customers:', error);
    }
  };

  const handleGenerateLink = async () => {
    setLoading(true);
    try {
      const result = await intakeService.generateIntakeLink({
        customerId: selectedCustomer?.id,
        customerName: selectedCustomer?.name,
        phoneNumber: phoneNumber || undefined,
      });
      setIntakeLink(result.link);
      setSmsText(result.smsText);
      Alert.alert('Success', 'Intake link generated successfully');
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || 'Failed to generate intake link'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendSMS = async () => {
    if (!intakeLink || !smsText) {
      Alert.alert('Error', 'Please generate an intake link first');
      return;
    }

    if (!phoneNumber.trim()) {
      Alert.alert('Error', 'Please enter a phone number');
      return;
    }

    setSendingSMS(true);
    try {
      if (smsConfigured) {
        // Send via backend API (Twilio)
        await smsService.sendSMS({
          phoneNumber: phoneNumber.trim(),
          message: smsText,
          customerId: selectedCustomer?.id,
        });
        Alert.alert('Success', 'SMS sent successfully via Twilio');
      } else {
        // Use native SMS app as fallback
        const opened = await smsService.openNativeSMS(phoneNumber.trim(), smsText);
        if (opened) {
          Alert.alert('Success', 'Opened SMS app with pre-filled message');
        } else {
          Alert.alert('Note', 'SMS app opened. Please paste the message manually.');
        }
      }
    } catch (error: any) {
      // If backend SMS fails, fallback to native SMS
      if (smsConfigured) {
        Alert.alert(
          'SMS Service Unavailable',
          'Backend SMS service failed. Opening native SMS app instead.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open SMS App',
              onPress: async () => {
                await smsService.openNativeSMS(phoneNumber.trim(), smsText);
              },
            },
          ]
        );
      } else {
        Alert.alert('Error', error.response?.data?.error?.message || 'Failed to send SMS');
      }
    } finally {
      setSendingSMS(false);
    }
  };

  const handleShareLink = async () => {
    if (!intakeLink) return;

    try {
      await Share.share({
        message: smsText || intakeLink,
        title: 'Intake Link',
      });
    } catch (error: any) {
      Alert.alert('Error', 'Failed to share link');
    }
  };

  const handleCopyLink = async () => {
    if (!intakeLink) return;
    await Clipboard.setStringAsync(intakeLink);
    Alert.alert('Link Copied', 'Intake link copied to clipboard');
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
            {selectedCustomer ? selectedCustomer.name : 'Select Customer (Optional)'}
          </Text>
        </TouchableOpacity>
        {selectedCustomer && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setSelectedCustomer(null);
              setPhoneNumber('');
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
                setPhoneNumber('');
                setShowCustomerPicker(false);
              }}
            >
              <Text style={styles.pickerItemName}>No Customer Selected</Text>
            </TouchableOpacity>
            {customers.map((customer) => (
              <TouchableOpacity
                key={customer.id}
                style={styles.pickerItem}
                onPress={() => {
                  setSelectedCustomer(customer);
                  setPhoneNumber(customer.phone || '');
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
        <Text style={styles.sectionTitle}>Phone Number</Text>
        <TextInput
          style={styles.input}
          placeholder="Phone number to send link to"
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          keyboardType="phone-pad"
        />
        <Text style={styles.helpText}>
          Enter the phone number where you want to send the intake link
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.generateButton, loading && styles.generateButtonDisabled]}
        onPress={handleGenerateLink}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.generateButtonText}>Generate Intake Link</Text>
        )}
      </TouchableOpacity>

      {intakeLink && (
        <View style={styles.linkSection}>
          <Text style={styles.linkTitle}>Intake Link Generated</Text>
          
          <View style={styles.linkBox}>
            <Text style={styles.linkText} selectable>
              {intakeLink}
            </Text>
          </View>

          {smsText && (
            <View style={styles.smsBox}>
              <Text style={styles.smsLabel}>SMS Text:</Text>
              <Text style={styles.smsText} selectable>
                {smsText}
              </Text>
            </View>
          )}

          <View style={styles.linkActions}>
            <TouchableOpacity
              style={[styles.linkButton, styles.smsButton, sendingSMS && styles.linkButtonDisabled]}
              onPress={handleSendSMS}
              disabled={sendingSMS || !phoneNumber.trim()}
            >
              {sendingSMS ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.linkButtonText}>
                  {smsConfigured ? '📱 Send SMS (Twilio)' : '📱 Send SMS'}
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.linkButton, styles.shareButton]}
              onPress={handleShareLink}
            >
              <Text style={styles.linkButtonText}>📤 Share</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.linkButton, styles.copyButton]}
              onPress={handleCopyLink}
            >
              <Text style={styles.linkButtonText}>📋 Copy</Text>
            </TouchableOpacity>
          </View>

          {smsConfigured === false && (
            <View style={styles.smsWarning}>
              <Text style={styles.smsWarningText}>
                ⚠️ Backend SMS (Twilio) not configured. Using native SMS app.
              </Text>
            </View>
          )}
        </View>
      )}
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
    marginBottom: 8,
  },
  helpText: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
  },
  generateButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    margin: 20,
  },
  generateButtonDisabled: {
    opacity: 0.6,
  },
  generateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  linkSection: {
    backgroundColor: '#fff',
    padding: 20,
    margin: 20,
    marginTop: 0,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  linkTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  linkBox: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  linkText: {
    fontSize: 14,
    color: '#007AFF',
    fontFamily: 'monospace',
  },
  smsBox: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  smsLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    marginBottom: 8,
  },
  smsText: {
    fontSize: 14,
    color: '#333',
  },
  linkActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  linkButton: {
    flex: 1,
    minWidth: 100,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkButtonDisabled: {
    opacity: 0.6,
  },
  smsButton: {
    backgroundColor: '#34C759',
  },
  shareButton: {
    backgroundColor: '#5856D6',
  },
  copyButton: {
    backgroundColor: '#007AFF',
  },
  linkButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  smsWarning: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#FFF3CD',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFC107',
  },
  smsWarningText: {
    fontSize: 12,
    color: '#856404',
    textAlign: 'center',
  },
});


