# Mobile App Performance Guide

This guide covers code splitting, bundle optimization, and performance best practices for the mobile app.

## Table of Contents

- [Code Splitting](#code-splitting)
- [Bundle Optimization](#bundle-optimization)
- [Performance Best Practices](#performance-best-practices)

## Code Splitting

### Using Lazy Loading

The mobile app includes utilities for lazy loading components to reduce initial bundle size:

```typescript
import { createLazyComponent } from './src/utils/codeSplitting';

// Create a lazy-loaded screen component
const LazyScreen = createLazyComponent(
  () => import('./src/screens/HeavyScreen')
);

// Use in navigation
<Stack.Screen name="Heavy" component={LazyScreen} />
```

### Preloading Components

Preload components before they're needed:

```typescript
import { preloadComponent } from './src/utils/codeSplitting';

// Preload on user interaction
const handleNavigation = async () => {
  await preloadComponent(() => import('./src/screens/NextScreen'));
  navigation.navigate('NextScreen');
};
```

## Bundle Optimization

### Dynamic Imports

Load heavy dependencies only when needed:

```typescript
import { dynamicImport, lazyDependencies } from './src/utils/bundleOptimization';

// Load chart library only when showing charts
const showChart = async () => {
  const ChartKit = await lazyDependencies.loadCharts();
  if (ChartKit) {
    // Use ChartKit
  }
};
```

### Memoization

Memoize expensive computations:

```typescript
import { memoize } from './src/utils/bundleOptimization';

const expensiveCalculation = memoize((input: string) => {
  // Expensive computation
  return result;
});
```

### Debounce and Throttle

Optimize frequent function calls:

```typescript
import { debounce, throttle } from './src/utils/bundleOptimization';

// Debounce search input
const debouncedSearch = debounce((query: string) => {
  performSearch(query);
}, 300);

// Throttle scroll events
const throttledScroll = throttle(() => {
  updateScrollPosition();
}, 100);
```

## Performance Best Practices

### 1. Image Optimization

Always use optimized images:

```typescript
import { optimizeImage } from './src/utils/imageOptimization';

const optimizedUri = await optimizeImage(imageUri, {
  maxWidth: 800,
  quality: 0.8,
});
```

### 2. List Virtualization

Use `VirtualizedList` for large lists:

```typescript
import VirtualizedList from './src/components/VirtualizedList';

<VirtualizedList
  data={largeDataSet}
  renderItem={({ item }) => <Item data={item} />}
  itemHeight={80}
/>
```

### 3. Avoid Unnecessary Re-renders

Use `React.memo` and `useMemo`:

```typescript
const ExpensiveComponent = React.memo(({ data }) => {
  const processedData = useMemo(() => {
    return expensiveProcessing(data);
  }, [data]);

  return <View>{/* Render */}</View>;
});
```

### 4. Code Splitting Strategy

- **Lazy load screens**: All screen components should be lazy-loaded
- **Preload on interaction**: Preload next screen when user starts navigation
- **Split heavy libraries**: Load chart/PDF libraries only when needed

### 5. Bundle Size Monitoring

Monitor bundle size during development:

```typescript
import { getBundleSizeInfo } from './src/utils/codeSplitting';

const bundleInfo = getBundleSizeInfo();
console.log('Bundle size:', bundleInfo.totalSize);
```

## Integration Example

Here's a complete example of optimizing a screen:

```typescript
import React, { lazy, Suspense } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createLazyComponent } from './src/utils/codeSplitting';
import { debounce } from './src/utils/bundleOptimization';

// Lazy load heavy component
const HeavyChart = createLazyComponent(
  () => import('./components/HeavyChart')
);

// Debounce search
const debouncedSearch = debounce((query: string) => {
  // Search logic
}, 300);

function OptimizedScreen() {
  return (
    <Suspense fallback={<ActivityIndicator />}>
      <HeavyChart />
    </Suspense>
  );
}
```

## Best Practices Summary

1. ✅ **Lazy load all screens** - Reduce initial bundle size
2. ✅ **Use dynamic imports** - Load heavy libraries on demand
3. ✅ **Memoize expensive operations** - Cache computation results
4. ✅ **Debounce/throttle frequent calls** - Reduce unnecessary work
5. ✅ **Optimize images** - Compress and resize before upload
6. ✅ **Virtualize long lists** - Use VirtualizedList for large datasets
7. ✅ **Monitor bundle size** - Track size during development

