/**
 * Virtualized List Component
 * Optimized list with virtualization for large datasets
 */

import React, { useMemo } from 'react';
import {
  FlatList,
  FlatListProps,
  ListRenderItem,
  StyleSheet,
  View,
  ActivityIndicator,
  Text,
} from 'react-native';

export interface VirtualizedListProps<T> extends Omit<FlatListProps<T>, 'renderItem'> {
  data: T[];
  renderItem: ListRenderItem<T>;
  loading?: boolean;
  emptyMessage?: string;
  estimatedItemSize?: number;
  maxToRenderPerBatch?: number;
  windowSize?: number;
  initialNumToRender?: number;
}

/**
 * Virtualized List with performance optimizations
 */
export function VirtualizedList<T>({
  data,
  renderItem,
  loading = false,
  emptyMessage = 'No items found',
  estimatedItemSize = 50,
  maxToRenderPerBatch = 10,
  windowSize = 21,
  initialNumToRender = 10,
  ...props
}: VirtualizedListProps<T>) {
  const optimizedProps = useMemo(() => ({
    // Performance optimizations
    removeClippedSubviews: true,
    maxToRenderPerBatch,
    windowSize,
    initialNumToRender,
    updateCellsBatchingPeriod: 50,
    getItemLayout: props.getItemLayout,
    // Memory optimizations
    keyExtractor: props.keyExtractor || ((item: any, index: number) => 
      item?.id?.toString() || index.toString()
    ),
  }), [maxToRenderPerBatch, windowSize, initialNumToRender, props.getItemLayout, props.keyExtractor]);

  const renderEmpty = () => {
    if (loading) {
      return (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" />
          <Text style={styles.emptyText}>Loading...</Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>{emptyMessage}</Text>
      </View>
    );
  };

  return (
    <FlatList
      {...props}
      {...optimizedProps}
      data={data}
      renderItem={renderItem}
      ListEmptyComponent={renderEmpty}
      // Additional performance props
      maintainVisibleContentPosition={
        props.maintainVisibleContentPosition || undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 16,
  },
});

export default VirtualizedList;

