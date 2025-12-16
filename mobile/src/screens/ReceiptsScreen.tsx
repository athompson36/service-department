/**
 * Receipts Screen
 * List and manage photo receipts
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { receiptService, Receipt } from '../services/receiptService';
import { getReceiptImageUrl } from '../services/receiptService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function ReceiptsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'processed' | 'assigned'>('all');

  useEffect(() => {
    loadReceipts();
  }, [filter]);

  const loadReceipts = async () => {
    try {
      setLoading(true);
      const filters: any = {};
      if (filter === 'pending') filters.status = 'pending';
      else if (filter === 'processed') filters.status = 'processed';
      else if (filter === 'assigned') filters.assigned = true;
      
      const data = await receiptService.getReceipts(filters);
      setReceipts(data);
    } catch (error: any) {
      console.error('Error loading receipts:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadReceipts();
  };

  const renderReceipt = ({ item }: { item: Receipt }) => {
    // Safely parse extractedDataJson - it might be a string or already an object
    let extractedData: any = null;
    if (item.extractedDataJson) {
      if (typeof item.extractedDataJson === 'string') {
        try {
          extractedData = JSON.parse(item.extractedDataJson);
        } catch (e) {
          console.warn('Failed to parse extractedDataJson:', e);
          extractedData = null;
        }
      } else {
        extractedData = item.extractedDataJson;
      }
    }
    const total = extractedData?.total || 0;
    const merchant = extractedData?.merchant || 'Unknown';

    return (
      <TouchableOpacity
        style={styles.receiptCard}
        onPress={() => navigation.navigate('ReceiptDetail', { receiptId: item.id })}
      >
        <Image
          source={{ uri: getReceiptImageUrl(item.id) }}
          style={styles.receiptThumbnail}
          resizeMode="cover"
        />
        <View style={styles.receiptInfo}>
          <Text style={styles.merchantName}>{merchant}</Text>
          <Text style={styles.receiptAmount}>${total.toFixed(2)}</Text>
          {extractedData?.date && (
            <Text style={styles.receiptDate}>
              {new Date(extractedData.date).toLocaleDateString()}
            </Text>
          )}
          <View style={styles.statusBadge}>
            <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
              {item.status}
            </Text>
          </View>
          {item.category && (
            <Text style={styles.categoryText}>{item.category}</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'pending': return '#FF9500';
      case 'processed': return '#34C759';
      case 'categorized': return '#007AFF';
      case 'assigned': return '#AF52DE';
      default: return '#8E8E93';
    }
  };

  if (loading && receipts.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {(['all', 'pending', 'processed', 'assigned'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterTab, filter === f && styles.filterTabActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={receipts}
        renderItem={renderReceipt}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No receipts found</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#1C1C1E',
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 8,
    backgroundColor: '#2C2C2E',
  },
  filterTabActive: {
    backgroundColor: '#007AFF',
  },
  filterText: {
    color: '#8E8E93',
    fontSize: 14,
    fontWeight: '500',
  },
  filterTextActive: {
    color: '#FFF',
  },
  list: {
    padding: 16,
  },
  receiptCard: {
    flexDirection: 'row',
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    marginBottom: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  receiptThumbnail: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#2C2C2E',
  },
  receiptInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },
  merchantName: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  receiptAmount: {
    color: '#34C759',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  receiptDate: {
    color: '#8E8E93',
    fontSize: 12,
    marginTop: 4,
  },
  statusBadge: {
    marginTop: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  categoryText: {
    color: '#8E8E93',
    fontSize: 12,
    marginTop: 4,
  },
  empty: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#8E8E93',
    fontSize: 16,
  },
});




