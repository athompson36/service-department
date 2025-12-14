/**
 * Job Materials Screen
 * View and manage materials for a job
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { jobMaterialsService } from '../services/jobMaterialsService';
import { JobMaterial } from '../types';

const SOURCE_COLORS: Record<string, string> = {
  TRUCK_STOCK: '#34C759',
  PURCHASE_ORDER: '#007AFF',
  OTHER: '#8E8E93',
};

const SOURCE_LABELS: Record<string, string> = {
  TRUCK_STOCK: 'Truck Stock',
  PURCHASE_ORDER: 'Purchase Order',
  OTHER: 'Other',
};

export default function JobMaterialsScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { jobId } = route.params as { jobId: string };

  const [materials, setMaterials] = useState<JobMaterial[]>([]);
  const [summary, setSummary] = useState<{
    total: number;
    sourceBreakdown: {
      truckStock: number;
      purchaseOrder: number;
      other: number;
    };
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMaterials = useCallback(async () => {
    try {
      const result = await jobMaterialsService.getJobMaterials(jobId);
      setMaterials(result.data);
      setSummary(result.summary);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load materials');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [jobId]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadMaterials();
  }, [loadMaterials]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {summary && (
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>Materials Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Materials:</Text>
            <Text style={styles.summaryValue}>{summary.total}</Text>
          </View>
          <View style={styles.summaryBreakdown}>
            <View style={styles.summaryItem}>
              <View style={[styles.summaryDot, { backgroundColor: SOURCE_COLORS.TRUCK_STOCK }]} />
              <Text style={styles.summaryItemText}>
                Truck Stock: {summary.sourceBreakdown.truckStock}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <View style={[styles.summaryDot, { backgroundColor: SOURCE_COLORS.PURCHASE_ORDER }]} />
              <Text style={styles.summaryItemText}>
                Purchase Order: {summary.sourceBreakdown.purchaseOrder}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <View style={[styles.summaryDot, { backgroundColor: SOURCE_COLORS.OTHER }]} />
              <Text style={styles.summaryItemText}>
                Other: {summary.sourceBreakdown.other}
              </Text>
            </View>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Materials ({materials.length})</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate('AddMaterial', { jobId })}
          >
            <Text style={styles.addButtonText}>+ Add</Text>
          </TouchableOpacity>
        </View>

        {materials.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No materials added yet</Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => navigation.navigate('AddMaterial', { jobId })}
            >
              <Text style={styles.emptyButtonText}>Add First Material</Text>
            </TouchableOpacity>
          </View>
        ) : (
          materials.map((material) => (
            <View key={material.id} style={styles.materialCard}>
              <View style={styles.materialHeader}>
                <View style={styles.materialInfo}>
                  <Text style={styles.materialName}>
                    {material.part?.name || 'Unknown Part'}
                  </Text>
                  <Text style={styles.materialQuantity}>
                    {material.quantity} {material.unit || 'units'}
                  </Text>
                </View>
                <View style={[styles.sourceBadge, { backgroundColor: SOURCE_COLORS[material.source] || '#8E8E93' }]}>
                  <Text style={styles.sourceBadgeText}>
                    {SOURCE_LABELS[material.source] || material.source}
                  </Text>
                </View>
              </View>
              {material.purchaseOrder && (
                <Text style={styles.poInfo}>
                  PO: {material.purchaseOrder.poNumber} ({material.purchaseOrder.supplier?.name})
                </Text>
              )}
              {material.notes && (
                <Text style={styles.notes}>{material.notes}</Text>
              )}
            </View>
          ))
        )}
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
  summary: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#666',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  summaryBreakdown: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  summaryItemText: {
    fontSize: 14,
    color: '#666',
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
  },
  addButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  materialCard: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  materialHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  materialInfo: {
    flex: 1,
  },
  materialName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  materialQuantity: {
    fontSize: 14,
    color: '#666',
  },
  sourceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  sourceBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  poInfo: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  },
  notes: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginBottom: 16,
  },
  emptyButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});


