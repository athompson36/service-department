/**
 * Customer Detail Screen
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { customerService } from '../services/customerService';
import { Customer } from '../types';
import { jobService } from '../services/jobService';
import { Job } from '../types';

export default function CustomerDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { customerId } = route.params as { customerId: string };

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [jobsLoading, setJobsLoading] = useState(false);

  useEffect(() => {
    loadCustomer();
    loadCustomerJobs();
  }, [customerId]);

  const loadCustomer = async () => {
    try {
      const data = await customerService.getCustomer(customerId);
      setCustomer(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load customer');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const loadCustomerJobs = async () => {
    setJobsLoading(true);
    try {
      const data = await jobService.getJobs({ customerId });
      setJobs(data);
    } catch (error: any) {
      console.error('Failed to load jobs:', error);
    } finally {
      setJobsLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Customer',
      'Are you sure you want to delete this customer? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Note: Delete endpoint may not exist yet
              Alert.alert('Error', 'Delete functionality not yet implemented');
              // await customerService.deleteCustomer(customerId);
              // Alert.alert('Success', 'Customer deleted');
              // navigation.goBack();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to delete customer');
            }
          },
        },
      ]
    );
  };

  const handlePhonePress = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleEmailPress = (email: string) => {
    Linking.openURL(`mailto:${email}`);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!customer) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Customer not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatarLarge}>
          <Text style={styles.avatarLargeText}>
            {customer.name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.customerName}>{customer.name}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Information</Text>
        {customer.phone && (
          <TouchableOpacity
            style={styles.contactRow}
            onPress={() => handlePhonePress(customer.phone!)}
          >
            <Text style={styles.contactIcon}>📞</Text>
            <Text style={styles.contactText}>{customer.phone}</Text>
            <Text style={styles.contactAction}>Call</Text>
          </TouchableOpacity>
        )}
        {customer.primaryEmail && (
          <TouchableOpacity
            style={styles.contactRow}
            onPress={() => handleEmailPress(customer.primaryEmail!)}
          >
            <Text style={styles.contactIcon}>✉️</Text>
            <Text style={styles.contactText}>{customer.primaryEmail}</Text>
            <Text style={styles.contactAction}>Email</Text>
          </TouchableOpacity>
        )}
        {!customer.phone && !customer.primaryEmail && (
          <Text style={styles.noContact}>No contact information</Text>
        )}
      </View>

      {customer.notes && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <Text style={styles.text}>{customer.notes}</Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.section}
        onPress={() => navigation.navigate('BillingProfiles', { customerId: customer.id })}
      >
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Billing Profiles</Text>
          <Text style={styles.sectionAction}>View All →</Text>
        </View>
      </TouchableOpacity>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Jobs ({jobs.length})</Text>
        {jobsLoading ? (
          <ActivityIndicator size="small" color="#007AFF" style={styles.jobsLoading} />
        ) : jobs.length === 0 ? (
          <Text style={styles.noJobs}>No jobs for this customer</Text>
        ) : (
          jobs.map((job) => (
            <TouchableOpacity
              key={job.id}
              style={styles.jobItem}
              onPress={() => navigation.navigate('JobDetail', { jobId: job.id })}
            >
              <View style={styles.jobItemHeader}>
                <Text style={styles.jobNumber}>{job.jobNumber || 'New'}</Text>
                <Text style={styles.jobStatus}>{job.status}</Text>
              </View>
              <Text style={styles.jobAddress}>
                {job.jobSiteAddressLine1}, {job.city}, {job.state}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Customer Information</Text>
        <Text style={styles.text}>Created: {new Date(customer.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(customer.updatedAt).toLocaleString()}</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.editButton]}
          onPress={() => navigation.navigate('EditCustomer', { customerId: customer.id })}
        >
          <Text style={[styles.actionButtonText, styles.editButtonText]}>Edit Customer</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.createJobButton]}
          onPress={() => navigation.navigate('CreateJob', { customerId: customer.id })}
        >
          <Text style={styles.actionButtonText}>Create Job</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={handleDelete}
        >
          <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete</Text>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: '#fff',
    padding: 30,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  avatarLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarLargeText: {
    color: '#fff',
    fontSize: 32,
    fontWeight: 'bold',
  },
  customerName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionAction: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  contactIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  contactText: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  contactAction: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  noContact: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  text: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  jobItem: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  jobItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  jobNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  jobStatus: {
    fontSize: 12,
    color: '#666',
    textTransform: 'capitalize',
  },
  jobAddress: {
    fontSize: 14,
    color: '#666',
  },
  jobsLoading: {
    marginVertical: 20,
  },
  noJobs: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  actions: {
    padding: 20,
    gap: 12,
  },
  actionButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  editButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  createJobButton: {
    backgroundColor: '#34C759',
  },
  deleteButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  editButtonText: {
    color: '#007AFF',
  },
  deleteButtonText: {
    color: '#FF3B30',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
  },
});


