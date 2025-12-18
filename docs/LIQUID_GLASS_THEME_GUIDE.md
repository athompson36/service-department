# Liquid Glass Theme Implementation Guide

## Overview

The Service Department apps now feature a modern **liquid glass (glassmorphism)** theme with translucent surfaces, blur effects, and smooth animations.

---

## Mobile App Implementation

### 1. Import Theme

```typescript
import { glassStyles, glassTheme } from '../theme/glassTheme';
import GlassCard from '../components/GlassCard';
```

### 2. Apply Glass Background

```typescript
<View style={glassStyles.background}>
  {/* Your content */}
</View>
```

### 3. Use Glass Cards

```typescript
// Basic glass card
<View style={glassStyles.glassCard}>
  <Text style={glassStyles.textPrimary}>Content</Text>
</View>

// Or use GlassCard component
<GlassCard>
  <Text style={glassStyles.textPrimary}>Content</Text>
</GlassCard>

// Elevated glass card
<GlassCard elevated intensity={30}>
  <Text style={glassStyles.textHeading}>Elevated Card</Text>
</GlassCard>
```

### 4. Glass Buttons

```typescript
<TouchableOpacity style={glassStyles.glassButtonPrimary}>
  <Text style={glassStyles.glassButtonText}>Click Me</Text>
</TouchableOpacity>

<TouchableOpacity style={glassStyles.glassButtonSecondary}>
  <Text style={glassStyles.glassButtonText}>Secondary</Text>
</TouchableOpacity>

<TouchableOpacity style={glassStyles.glassButtonDanger}>
  <Text style={glassStyles.glassButtonText}>Delete</Text>
</TouchableOpacity>
```

### 5. Glass Inputs

```typescript
<TextInput
  style={glassStyles.glassInput}
  placeholder="Enter text..."
  placeholderTextColor={glassTheme.colors.text.tertiary}
/>
```

### 6. Complete Example Screen

```typescript
import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { glassStyles } from '../theme/glassTheme';
import GlassCard from '../components/GlassCard';

export default function ExampleScreen() {
  return (
    <View style={glassStyles.background}>
      <ScrollView style={glassStyles.container}>
        <GlassCard elevated>
          <Text style={glassStyles.textHeading}>Welcome</Text>
          <Text style={glassStyles.textPrimary}>
            This is a glass card with blur effects
          </Text>
        </GlassCard>
        
        <GlassCard style={{ marginTop: 16 }}>
          <Text style={glassStyles.textSecondary}>
            Another glass card with standard elevation
          </Text>
        </GlassCard>
      </ScrollView>
    </View>
  );
}
```

---

## macOS Admin App Implementation

### 1. Import Theme CSS

```jsx
import '../theme/glassTheme.css';
```

### 2. Apply Glass Background

```jsx
<div className="bg-gradient">
  {/* Your content */}
</div>
```

### 3. Use Glass Cards

```jsx
<div className="glass-card">
  <h2 className="text-heading">Content</h2>
  <p className="text-primary">Glass card with blur effect</p>
</div>

<div className="glass-card-elevated">
  <h2 className="text-heading-large">Elevated Card</h2>
  <p className="text-secondary">Higher elevation with more blur</p>
</div>
```

### 4. Glass Buttons

```jsx
<button className="glass-button glass-button-primary">
  Primary Button
</button>

<button className="glass-button glass-button-secondary">
  Secondary Button
</button>

<button className="glass-button glass-button-danger">
  Danger Button
</button>
```

### 5. Glass Inputs

```jsx
<input
  type="text"
  className="glass-input"
  placeholder="Enter text..."
/>
```

### 6. Glass Widgets

```jsx
<div className="glass-widget">
  <h3 className="text-heading">Widget Title</h3>
  <p className="text-primary">Widget content</p>
</div>
```

### 7. Complete Example Page

```jsx
import React from 'react';
import '../theme/glassTheme.css';

export default function ExamplePage() {
  return (
    <div className="bg-gradient" style={{ padding: '24px' }}>
      <div className="glass-card-elevated">
        <h1 className="text-heading-large">Welcome</h1>
        <p className="text-primary">
          This is a glass card with blur effects
        </p>
      </div>
      
      <div className="glass-card" style={{ marginTop: '16px' }}>
        <h2 className="text-heading">Another Card</h2>
        <p className="text-secondary">
          Standard glass card
        </p>
      </div>
      
      <button className="glass-button glass-button-primary">
        Click Me
      </button>
    </div>
  );
}
```

---

## Theme Customization

### Mobile App

Edit `mobile/src/theme/glassTheme.ts` to customize:

- Colors (backgrounds, glass surfaces, accents)
- Spacing values
- Border radius
- Typography
- Animation durations

### macOS Admin App

Edit `admin-app/src/theme/glassTheme.css` to customize:

- CSS variables in `:root`
- Glass effect intensity
- Shadow values
- Animation timings

---

## Best Practices

1. **Layer Depth**: Use elevated cards sparingly for important content
2. **Contrast**: Ensure text is readable on glass surfaces
3. **Performance**: Limit blur effects on long lists (use regular cards)
4. **Consistency**: Use theme constants instead of hardcoded values
5. **Accessibility**: Maintain sufficient contrast ratios

---

## Migration Guide

### Updating Existing Screens

1. Replace `backgroundColor: '#fff'` with `glassStyles.glassCard`
2. Replace `backgroundColor: '#f5f5f5'` with `glassStyles.background`
3. Update text colors to use `glassStyles.textPrimary`, etc.
4. Replace buttons with glass button styles
5. Add `GlassCard` wrapper for card-like containers

### Example Migration

**Before:**
```typescript
<View style={{ backgroundColor: '#fff', padding: 16, borderRadius: 8 }}>
  <Text style={{ color: '#333' }}>Content</Text>
</View>
```

**After:**
```typescript
<GlassCard>
  <Text style={glassStyles.textPrimary}>Content</Text>
</GlassCard>
```

---

## Troubleshooting

### Mobile App

**Issue**: Blur not working
- **Solution**: Ensure `expo-blur` is installed and `expo-blur` plugin is in `app.json`

**Issue**: Performance issues
- **Solution**: Reduce `intensity` prop on `GlassCard` or use regular `View` with `glassStyles.glassCard`

### macOS Admin App

**Issue**: Blur not working
- **Solution**: Check browser compatibility (Chrome 76+, Safari 9+, Firefox 103+)

**Issue**: Styles not applying
- **Solution**: Ensure `glassTheme.css` is imported in your component

---

## Resources

- [Glassmorphism Design Guide](https://www.figma.com/community/file/1018018245001341134)
- [CSS Backdrop Filter MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter)
- [Expo Blur Documentation](https://docs.expo.dev/versions/latest/sdk/blur/)

---

**Theme Status**: ✅ Ready for use  
**Last Updated**: $(date)









