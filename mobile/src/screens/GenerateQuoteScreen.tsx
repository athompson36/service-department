/**
 * Generate Quote Screen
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
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { quoteService, GenerateQuoteData } from '../services/quoteService';
import { jobService } from '../services/jobService';
import { Job } from '../types';

export default function GenerateQuoteScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { jobId } = route.params as { jobId: string };

  const [loading, setLoading] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [job, setJob] = useState<Job | null>(null);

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
    setLoading(true);
    try {
      const quoteData: GenerateQuoteData = {
        useAI,
        quoteConfig: {
          materialMarkupPercent: 30,
          serviceFee: 150,
          minimumCharge: 500,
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

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quote Options</Text>
        
        <View style={styles.switchRow}>
          <View style={styles.switchLabel}>
            <Text style={styles.switchText}>Use AI for Material Detection</Text>
            <Text style={styles.switchDescription}>
              Analyze job photos to automatically detect materials
            </Text>
          </View>
          <Switch value={useAI} onValueChange={setUseAI} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quote Configuration</Text>
        <Text style={styles.configText}>
          Material Markup: 30%
        </Text>
        <Text style={styles.configText}>
          Service Fee: $150
        </Text>
        <Text style={styles.configText}>
          Minimum Charge: $500
        </Text>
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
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
  configText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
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
});


