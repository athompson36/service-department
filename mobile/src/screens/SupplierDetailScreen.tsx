/**
 * Supplier Detail Screen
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
import { suppliersService } from '../services/suppliersService';
import { Supplier } from '../types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SupplierDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { supplierId } = route.params as { supplierId: string };

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSupplier();
  }, [supplierId]);

  const loadSupplier = async () => {
    try {
      const data = await suppliersService.getSupplier(supplierId);
      setSupplier(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load supplier');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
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

  if (!supplier) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Supplier not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatarLarge}>
          <Text style={styles.avatarLargeText}>
            {supplier.name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.supplierName}>{supplier.name}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Information</Text>
        {supplier.contactName && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Contact Name:</Text>
            <Text style={styles.infoValue}>{supplier.contactName}</Text>
          </View>
        )}
        {supplier.phone && (
          <TouchableOpacity
            style={styles.contactRow}
            onPress={() => handlePhonePress(supplier.phone!)}
          >
            <Text style={styles.contactIcon}>📞</Text>
            <Text style={styles.contactText}>{supplier.phone}</Text>
            <Text style={styles.contactAction}>Call</Text>
          </TouchableOpacity>
        )}
        {supplier.email && (
          <TouchableOpacity
            style={styles.contactRow}
            onPress={() => handleEmailPress(supplier.email!)}
          >
            <Text style={styles.contactIcon}>✉️</Text>
            <Text style={styles.contactText}>{supplier.email}</Text>
            <Text style={styles.contactAction}>Email</Text>
          </TouchableOpacity>
        )}
        {supplier.address && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Address:</Text>
            <Text style={styles.infoValue}>{supplier.address}</Text>
          </View>
        )}
      </View>

      {supplier.notes && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <Text style={styles.text}>{supplier.notes}</Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.actionButton}
        onPress={() => navigation.navigate('SupplierParts', { supplierId: supplier.id })}
      >
        <Text style={styles.actionButtonText}>📦 View Parts Catalog</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.actionButton, styles.createPOButton]}
        onPress={() => navigation.navigate('CreatePurchaseOrder', { supplierId: supplier.id })}
      >
        <Text style={styles.actionButtonText}>🛒 Create Purchase Order</Text>
      </TouchableOpacity>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Metadata</Text>
        <Text style={styles.text}>Created: {new Date(supplier.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(supplier.updatedAt).toLocaleString()}</Text>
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
    backgroundColor: '#5856D6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarLargeText: {
    color: '#fff',
    fontSize: 32,
    fontWeight: 'bold',
  },
  supplierName: {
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
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 16,
    color: '#666',
  },
  infoValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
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
  text: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
  },
  actionButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    margin: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  createPOButton: {
    backgroundColor: '#34C759',
    marginTop: 0,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});


