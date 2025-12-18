/**
 * Billing Profile Detail Screen
 * View and manage a billing profile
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
  RefreshControl,
  Linking,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { billingProfileService, BillingProfile } from '../services/billingProfileService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function BillingProfileDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { profileId, customerId } = route.params as { profileId: string; customerId: string };

  const [profile, setProfile] = useState<BillingProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadBillingProfile();
  }, [profileId]);

  const loadBillingProfile = async () => {
    try {
      const data = await billingProfileService.getBillingProfile(profileId);
      setProfile(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load billing profile');
      navigation.goBack();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadBillingProfile();
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Billing Profile',
      `Are you sure you want to delete "${profile?.label || profile?.billingName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await billingProfileService.deleteBillingProfile(profileId);
              Alert.alert('Success', 'Billing profile deleted', [
                { text: 'OK', onPress: () => navigation.goBack() },
              ]);
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to delete billing profile');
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

  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Billing profile not found</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        {profile.label && (
          <Text style={styles.label}>{profile.label}</Text>
        )}
        <Text style={styles.profileName}>{profile.billingName}</Text>
        {profile.isDefault && (
          <View style={styles.defaultBadge}>
            <Text style={styles.defaultBadgeText}>Default</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Billing Address</Text>
        <Text style={styles.text}>{profile.billingAddressLine1}</Text>
        {profile.billingAddressLine2 && (
          <Text style={styles.text}>{profile.billingAddressLine2}</Text>
        )}
        <Text style={styles.text}>
          {profile.city}, {profile.state} {profile.postalCode}
        </Text>
        <Text style={styles.text}>{profile.country}</Text>
      </View>

      {(profile.billingEmail || profile.billingPhone) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact Information</Text>
          {profile.billingEmail && (
            <TouchableOpacity
              style={styles.contactRow}
              onPress={() => handleEmailPress(profile.billingEmail!)}
            >
              <Text style={styles.contactIcon}>✉️</Text>
              <Text style={styles.contactText}>{profile.billingEmail}</Text>
              <Text style={styles.contactAction}>Email</Text>
            </TouchableOpacity>
          )}
          {profile.billingPhone && (
            <TouchableOpacity
              style={styles.contactRow}
              onPress={() => handlePhonePress(profile.billingPhone!)}
            >
              <Text style={styles.contactIcon}>📞</Text>
              <Text style={styles.contactText}>{profile.billingPhone}</Text>
              <Text style={styles.contactAction}>Call</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Metadata</Text>
        <Text style={styles.text}>Created: {new Date(profile.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(profile.updatedAt).toLocaleString()}</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.editButton]}
          onPress={() => navigation.navigate('CreateBillingProfile', { customerId, profileId: profile.id })}
        >
          <Text style={[styles.actionButtonText, styles.editButtonText]}>Edit Profile</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={handleDelete}
        >
          <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete Profile</Text>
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
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  label: {
    fontSize: 14,
    color: '#666',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  profileName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  defaultBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#007AFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  defaultBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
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
  actions: {
    padding: 20,
    gap: 12,
  },
  actionButton: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  editButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  deleteButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  actionButtonText: {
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









