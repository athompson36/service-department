/**
 * Part Detail Screen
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
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { partsService } from '../services/partsService';
import { Part } from '../types';

export default function PartDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { partId } = route.params as { partId: string };

  const [part, setPart] = useState<Part | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPart();
  }, [partId]);

  const loadPart = async () => {
    try {
      const data = await partsService.getPart(partId);
      setPart(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load part');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!part) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Part not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.partName}>{part.name}</Text>
        <View style={styles.badges}>
          {part.isCommon && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>⭐ Common</Text>
            </View>
          )}
          {part.isTruckStock && (
            <View style={[styles.badge, styles.truckStockBadge]}>
              <Text style={styles.badgeText}>🚚 Truck Stock</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Part Information</Text>
        {part.partNumber && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Part Number:</Text>
            <Text style={styles.infoValue}>{part.partNumber}</Text>
          </View>
        )}
        {part.category && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Category:</Text>
            <Text style={styles.infoValue}>{part.category}</Text>
          </View>
        )}
        {part.defaultUnit && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Default Unit:</Text>
            <Text style={styles.infoValue}>{part.defaultUnit}</Text>
          </View>
        )}
      </View>

      {part.description && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.text}>{part.description}</Text>
        </View>
      )}

      {part._count && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Usage Statistics</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Used in Jobs:</Text>
            <Text style={styles.infoValue}>{part._count.jobMaterials}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Available from Suppliers:</Text>
            <Text style={styles.infoValue}>{part._count.supplierParts}</Text>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Metadata</Text>
        <Text style={styles.text}>Created: {new Date(part.createdAt).toLocaleString()}</Text>
        <Text style={styles.text}>Updated: {new Date(part.updatedAt).toLocaleString()}</Text>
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
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  partName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  badges: {
    flexDirection: 'row',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FF9500',
  },
  truckStockBadge: {
    backgroundColor: '#34C759',
  },
  badgeText: {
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
});










