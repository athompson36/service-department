/**
 * Generate Quote Screen
 * Enhanced with editable configuration options
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Switch,
  TextInput,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { quoteService, GenerateQuoteData } from '../services/quoteService';
import { jobService } from '../services/jobService';
import { Job } from '../types';
import { checkJobBillingEmail } from '../utils/billingValidation';

export default function GenerateQuoteScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { jobId } = route.params as { jobId: string };

  const [loading, setLoading] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  
  // Quote configuration
  const [materialMarkup, setMaterialMarkup] = useState('30');
  const [laborRate, setLaborRate] = useState('125');
  const [serviceFee, setServiceFee] = useState('150');
  const [minimumCharge, setMinimumCharge] = useState('500');
  const [taxRate, setTaxRate] = useState('0');
  const [showAdvanced, setShowAdvanced] = useState(false);

  React.useEffect(() => {
    loadJob();
  }, [jobId]);

  const loadJob = async () => {
    try {
      const data = await jobService.getJob(jobId);
      setJob(data);
    } catch (error: any) {
      Alert.alert('Error', 'Failed to load job');
    }
  };

  const handleGenerate = async () => {
    // Check billing email first
    if (!job) {
      Alert.alert('Error', 'Job information not loaded');
      return;
    }

    const billingCheck = await checkJobBillingEmail(job);
    if (!billingCheck.hasEmail) {
      Alert.alert(
        'Billing Email Required',
        billingCheck.message || 'A billing email is required to generate quotes. Please add a billing email to the customer\'s billing profile.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Go to Billing Profiles',
            onPress: () => {
              navigation.navigate('BillingProfiles', { customerId: job.customerId });
            },
          },
        ]
      );
      return;
    }

    // Validate inputs
    const markup = parseFloat(materialMarkup);
    const labor = parseFloat(laborRate);
    const fee = parseFloat(serviceFee);
    const minimum = parseFloat(minimumCharge);
    const tax = parseFloat(taxRate);

    if (isNaN(markup) || markup < 0 || markup > 100) {
      Alert.alert('Error', 'Material markup must be between 0 and 100');
      return;
    }
    if (isNaN(labor) || labor < 0) {
      Alert.alert('Error', 'Labor rate must be a positive number');
      return;
    }
    if (isNaN(fee) || fee < 0) {
      Alert.alert('Error', 'Service fee must be a positive number');
      return;
    }
    if (isNaN(minimum) || minimum < 0) {
      Alert.alert('Error', 'Minimum charge must be a positive number');
      return;
    }
    if (isNaN(tax) || tax < 0 || tax > 100) {
      Alert.alert('Error', 'Tax rate must be between 0 and 100');
      return;
    }

    setLoading(true);
    try {
      const quoteData: GenerateQuoteData = {
        useAI,
        quoteConfig: {
          materialMarkupPercent: markup,
          laborRate: labor,
          serviceFee: fee,
          minimumCharge: minimum,
          taxRate: tax,
        },
      };

      const quote = await quoteService.generateQuote(jobId, quoteData);
      Alert.alert('Success', 'Quote generated successfully', [
        {
          text: 'OK',
          onPress: () => navigation.navigate('QuoteDetail', { quoteId: quote.id }),
        },
      ]);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.error?.message || 'Failed to generate quote'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Job Information</Text>
        {job && (
          <>
            <Text style={styles.text}>Job: {job.jobNumber || 'New'}</Text>
            <Text style={styles.text}>Customer: {job.customer?.name || 'Unknown'}</Text>
            <Text style={styles.text}>
              Address: {job.jobSiteAddressLine1}, {job.city}, {job.state}
            </Text>
          </>
        )}
      </View>

      {job && (
        <View style={styles.warningSection}>
          <Text style={styles.warningTitle}>⚠️ Billing Email Required</Text>
          <Text style={styles.warningText}>
            A billing email must be set on the customer's billing profile to generate quotes and invoices.
          </Text>
          <TouchableOpacity
            style={styles.warningButton}
            onPress={() => {
              if (job.customerId) {
                navigation.navigate('BillingProfiles', { customerId: job.customerId });
              }
            }}
          >
            <Text style={styles.warningButtonText}>Check Billing Profiles</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quote Options</Text>
        
        <View style={styles.switchRow}>
          <View style={styles.switchLabel}>
            <Text style={styles.switchText}>Use AI for Material Detection</Text>
            <Text style={styles.switchDescription}>
              Analyze job photos to automatically detect materials and scope
            </Text>
          </View>
          <Switch value={useAI} onValueChange={setUseAI} />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quote Configuration</Text>
          <TouchableOpacity onPress={() => setShowAdvanced(!showAdvanced)}>
            <Text style={styles.toggleText}>
              {showAdvanced ? 'Hide' : 'Show'} Advanced
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.configRow}>
          <Text style={styles.configLabel}>Material Markup (%):</Text>
          <TextInput
            style={styles.configInput}
            value={materialMarkup}
            onChangeText={setMaterialMarkup}
            keyboardType="numeric"
            placeholder="30"
          />
        </View>

        <View style={styles.configRow}>
          <Text style={styles.configLabel}>Service Fee ($):</Text>
          <TextInput
            style={styles.configInput}
            value={serviceFee}
            onChangeText={setServiceFee}
            keyboardType="numeric"
            placeholder="150"
          />
        </View>

        <View style={styles.configRow}>
          <Text style={styles.configLabel}>Minimum Charge ($):</Text>
          <TextInput
            style={styles.configInput}
            value={minimumCharge}
            onChangeText={setMinimumCharge}
            keyboardType="numeric"
            placeholder="500"
          />
        </View>

        {showAdvanced && (
          <>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Labor Rate ($/hr):</Text>
              <TextInput
                style={styles.configInput}
                value={laborRate}
                onChangeText={setLaborRate}
                keyboardType="numeric"
                placeholder="125"
              />
            </View>

            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Tax Rate (%):</Text>
              <TextInput
                style={styles.configInput}
                value={taxRate}
                onChangeText={setTaxRate}
                keyboardType="numeric"
                placeholder="0"
              />
            </View>
          </>
        )}

        <Text style={styles.configNote}>
          These settings can be adjusted after quote generation
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.generateButton, loading && styles.generateButtonDisabled]}
        onPress={handleGenerate}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.generateButtonText}>Generate Quote</Text>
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
  toggleText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
  },
  text: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  switchLabel: {
    flex: 1,
    marginRight: 16,
  },
  switchText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  switchDescription: {
    fontSize: 14,
    color: '#666',
  },
  configRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  configLabel: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  configInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    width: 120,
    textAlign: 'right',
  },
  configNote: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
    marginTop: 8,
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
  warningSection: {
    backgroundColor: '#FFF3CD',
    padding: 16,
    margin: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFC107',
  },
  warningTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#856404',
    marginBottom: 8,
  },
  warningText: {
    fontSize: 14,
    color: '#856404',
    marginBottom: 12,
    lineHeight: 20,
  },
  warningButton: {
    backgroundColor: '#FFC107',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  warningButtonText: {
    color: '#856404',
    fontSize: 14,
    fontWeight: '600',
  },
});
