/**
 * Supplier Parts Screen
 * Shows all parts available from a specific supplier/distributor
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { supplierPartsService } from '../services/supplierPartsService';
import { suppliersService } from '../services/suppliersService';
import { SupplierPart, Supplier } from '../types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SupplierPartsScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { supplierId } = route.params as { supplierId: string };

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [parts, setParts] = useState<SupplierPart[]>([]);
  const [filteredParts, setFilteredParts] = useState<SupplierPart[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>();
  const [categories, setCategories] = useState<string[]>([]);

  const debounceTimeout = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadSupplier();
    loadParts();
  }, [supplierId]);

  useEffect(() => {
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    debounceTimeout.current = setTimeout(() => {
      filterParts();
    }, 300);
  }, [searchQuery, selectedCategory, parts]);

  const loadSupplier = async () => {
    try {
      const data = await suppliersService.getSupplier(supplierId);
      setSupplier(data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load supplier');
    }
  };

  const loadParts = useCallback(async () => {
    try {
      const data = await supplierPartsService.getSupplierParts({ supplierId });
      setParts(data);
      setFilteredParts(data);
      
      // Extract unique categories
      const uniqueCategories = Array.from(
        new Set(data.map((sp) => sp.part?.category).filter(Boolean) as string[])
      ).sort();
      setCategories(uniqueCategories);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load parts');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [supplierId]);

  const filterParts = () => {
    let filtered = [...parts];

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (sp) =>
          sp.part?.name.toLowerCase().includes(query) ||
          sp.supplierSku.toLowerCase().includes(query) ||
          sp.part?.partNumber?.toLowerCase().includes(query) ||
          sp.supplierDescription?.toLowerCase().includes(query)
      );
    }

    // Filter by category
    if (selectedCategory) {
      filtered = filtered.filter((sp) => sp.part?.category === selectedCategory);
    }

    setFilteredParts(filtered);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadParts();
  }, [loadParts]);

  const formatCurrency = (amount?: number | string) => {
    if (!amount) return 'N/A';
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return `$${num.toFixed(2)}`;
  };

  const renderPartItem = ({ item }: { item: SupplierPart }) => (
    <TouchableOpacity
      style={styles.partCard}
      onPress={() => {
        // Navigate to create PO with this part pre-selected
        navigation.navigate('CreatePurchaseOrder', { 
          supplierId: supplierId,
          preSelectedPartId: item.partId 
        });
      }}
    >
      <View style={styles.partHeader}>
        <View style={styles.partInfo}>
          <Text style={styles.partName}>{item.part?.name || 'Unknown Part'}</Text>
          <Text style={styles.partCategory}>{item.part?.category}</Text>
          <Text style={styles.supplierSku}>SKU: {item.supplierSku}</Text>
          {item.supplierDescription && (
            <Text style={styles.supplierDescription}>{item.supplierDescription}</Text>
          )}
        </View>
        <View style={styles.priceContainer}>
          {item.lastCost ? (
            <Text style={styles.price}>{formatCurrency(item.lastCost)}</Text>
          ) : (
            <Text style={styles.priceUnavailable}>No price</Text>
          )}
          {item.lastCostUpdatedAt && (
            <Text style={styles.priceDate}>
              Updated: {new Date(item.lastCostUpdatedAt).toLocaleDateString()}
            </Text>
          )}
        </View>
      </View>
      {!item.isActive && (
        <View style={styles.inactiveBadge}>
          <Text style={styles.inactiveText}>Inactive</Text>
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
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{supplier?.name || 'Supplier'} Parts Catalog</Text>
        <Text style={styles.headerSubtitle}>
          {filteredParts.length} part{filteredParts.length !== 1 ? 's' : ''} available
        </Text>
        <TouchableOpacity
          style={styles.createPOButton}
          onPress={() => navigation.navigate('CreatePurchaseOrder', { supplierId })}
        >
          <Text style={styles.createPOButtonText}>🛒 Create Purchase Order</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by part name, SKU, or description..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => setSearchQuery('')}
          >
            <Text style={styles.clearButtonText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {categories.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoriesContainer}
          contentContainerStyle={styles.categoriesContent}
        >
          <TouchableOpacity
            style={[styles.categoryChip, !selectedCategory && styles.categoryChipActive]}
            onPress={() => setSelectedCategory(undefined)}
          >
            <Text style={[styles.categoryChipText, !selectedCategory && styles.categoryChipTextActive]}>
              All
            </Text>
          </TouchableOpacity>
          {categories.map((category) => (
            <TouchableOpacity
              key={category}
              style={[styles.categoryChip, selectedCategory === category && styles.categoryChipActive]}
              onPress={() => setSelectedCategory(category)}
            >
              <Text style={[styles.categoryChipText, selectedCategory === category && styles.categoryChipTextActive]}>
                {category}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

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
            <Text style={styles.emptySubtext}>
              {searchQuery || selectedCategory
                ? 'Try adjusting your search or filters'
                : 'No parts available from this supplier'}
            </Text>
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
  header: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  searchContainer: {
    backgroundColor: '#fff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  clearButton: {
    marginLeft: 8,
    padding: 8,
  },
  clearButtonText: {
    fontSize: 18,
    color: '#666',
  },
  categoriesContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  categoriesContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
    marginRight: 8,
  },
  categoryChipActive: {
    backgroundColor: '#007AFF',
  },
  categoryChipText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  categoryChipTextActive: {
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
  },
  partInfo: {
    flex: 1,
    marginRight: 12,
  },
  partName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  partCategory: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  supplierSku: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
    marginBottom: 4,
  },
  supplierDescription: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  price: {
    fontSize: 18,
    fontWeight: '600',
    color: '#34C759',
    marginBottom: 4,
  },
  priceUnavailable: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  priceDate: {
    fontSize: 12,
    color: '#999',
  },
  inactiveBadge: {
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: '#FFE5E5',
    alignSelf: 'flex-start',
  },
  inactiveText: {
    fontSize: 12,
    color: '#FF3B30',
    fontWeight: '500',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
  },
  createPOButton: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#34C759',
    borderRadius: 8,
    alignItems: 'center',
  },
  createPOButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

