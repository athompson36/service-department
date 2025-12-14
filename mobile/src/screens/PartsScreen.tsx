/**
 * Parts List Screen
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  TextInput,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
import { partsService } from '../services/partsService';
import { Part } from '../types';

export default function PartsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [parts, setParts] = useState<Part[]>([]);
  const [filteredParts, setFilteredParts] = useState<Part[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>();
  const [showCommonOnly, setShowCommonOnly] = useState(false);
  const [showTruckStockOnly, setShowTruckStockOnly] = useState(false);

  const loadParts = useCallback(async () => {
    try {
      const [partsData, categoriesData] = await Promise.all([
        partsService.getParts({
          category: selectedCategory,
          search: searchQuery || undefined,
          isCommon: showCommonOnly || undefined,
          isTruckStock: showTruckStockOnly || undefined,
        }),
        partsService.getCategories(),
      ]);
      setParts(partsData);
      setFilteredParts(partsData);
      setCategories(categoriesData);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load parts');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCategory, searchQuery, showCommonOnly, showTruckStockOnly]);

  useEffect(() => {
    loadParts();
  }, [loadParts]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadParts();
  }, [loadParts]);

  const renderPartItem = ({ item }: { item: Part }) => (
    <TouchableOpacity
      style={styles.partCard}
      onPress={() => navigation.navigate('PartDetail', { partId: item.id })}
    >
      <View style={styles.partHeader}>
        <View style={styles.partInfo}>
          <Text style={styles.partName}>{item.name}</Text>
          {item.partNumber && (
            <Text style={styles.partNumber}>Part #: {item.partNumber}</Text>
          )}
          {item.category && (
            <Text style={styles.category}>{item.category}</Text>
          )}
        </View>
        <View style={styles.badges}>
          {item.isCommon && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>⭐ Common</Text>
            </View>
          )}
          {item.isTruckStock && (
            <View style={[styles.badge, styles.truckStockBadge]}>
              <Text style={styles.badgeText}>🚚 Truck</Text>
            </View>
          )}
        </View>
      </View>
      {item.description && (
        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>
      )}
      {item._count && (
        <View style={styles.stats}>
          <Text style={styles.statText}>
            Used in {item._count.jobMaterials} jobs
          </Text>
          {item._count.supplierParts > 0 && (
            <Text style={styles.statText}>
              {item._count.supplierParts} suppliers
            </Text>
          )}
        </View>
      )}
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search parts..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
          <TouchableOpacity
            style={[styles.filterChip, !selectedCategory && styles.filterChipActive]}
            onPress={() => setSelectedCategory(undefined)}
          >
            <Text style={[styles.filterChipText, !selectedCategory && styles.filterChipTextActive]}>
              All
            </Text>
          </TouchableOpacity>
          {categories.map((category) => (
            <TouchableOpacity
              key={category}
              style={[styles.filterChip, selectedCategory === category && styles.filterChipActive]}
              onPress={() => setSelectedCategory(category)}
            >
              <Text style={[styles.filterChipText, selectedCategory === category && styles.filterChipTextActive]}>
                {category}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.toggle, showCommonOnly && styles.toggleActive]}
          onPress={() => setShowCommonOnly(!showCommonOnly)}
        >
          <Text style={[styles.toggleText, showCommonOnly && styles.toggleTextActive]}>
            ⭐ Common Only
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggle, showTruckStockOnly && styles.toggleActive]}
          onPress={() => setShowTruckStockOnly(!showTruckStockOnly)}
        >
          <Text style={[styles.toggleText, showTruckStockOnly && styles.toggleTextActive]}>
            🚚 Truck Stock
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredParts}
        renderItem={renderPartItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No parts found</Text>
          </View>
        }
      />
    </View>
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
  searchContainer: {
    backgroundColor: '#fff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  searchInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  filterContainer: {
    backgroundColor: '#fff',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  categoryScroll: {
    paddingHorizontal: 12,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: '#f0f0f0',
  },
  filterChipActive: {
    backgroundColor: '#007AFF',
  },
  filterChipText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  toggleContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 8,
  },
  toggle: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  toggleActive: {
    backgroundColor: '#007AFF',
  },
  toggleText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  toggleTextActive: {
    color: '#fff',
  },
  list: {
    padding: 16,
  },
  partCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  partHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  partInfo: {
    flex: 1,
  },
  partName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  partNumber: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  category: {
    fontSize: 12,
    color: '#999',
    textTransform: 'uppercase',
  },
  badges: {
    flexDirection: 'row',
    gap: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FF9500',
  },
  truckStockBadge: {
    backgroundColor: '#34C759',
  },
  badgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  description: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    marginBottom: 8,
  },
  stats: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  statText: {
    fontSize: 12,
    color: '#999',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
});

