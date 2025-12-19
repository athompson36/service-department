# Device-Specific Testing Guide

This document provides guidance for testing device-specific features and platform differences in the mobile app.

## Overview

Device-specific tests verify that the app works correctly on different devices, operating systems, and platforms. This includes:
- iOS vs Android differences
- Different screen sizes
- Device capabilities (camera, GPS, etc.)
- Platform-specific features

## Testing Tools

### React Native Testing Library

For unit and integration tests that can run on both platforms.

### Detox

For E2E tests that run on actual devices/simulators.

### Manual Testing Checklist

For features that require human verification.

## Platform-Specific Testing

### iOS Testing

#### Simulator Testing

```bash
# Run on iOS simulator
npm run ios

# Run specific simulator
npm run ios -- --simulator="iPhone 14 Pro"
```

#### Device Testing

```bash
# Run on physical device
npm run ios -- --device
```

#### Key iOS Features to Test

1. **Safe Area Handling**
   - Notch support
   - Home indicator
   - Status bar

2. **Haptic Feedback**
   - Touch feedback
   - Long press feedback

3. **iOS-Specific UI**
   - Native navigation
   - Action sheets
   - Alerts

4. **Permissions**
   - Camera permissions
   - Photo library permissions
   - Notifications

### Android Testing

#### Emulator Testing

```bash
# Run on Android emulator
npm run android

# Run specific emulator
npm run android -- --deviceId="Pixel_5_API_31"
```

#### Device Testing

```bash
# Run on physical device
npm run android -- --device
```

#### Key Android Features to Test

1. **Back Button**
   - Hardware back button
   - Navigation back
   - App exit

2. **Material Design**
   - Material components
   - Ripple effects
   - Elevation

3. **Android-Specific UI**
   - Bottom navigation
   - Floating action buttons
   - Snackbars

4. **Permissions**
   - Runtime permissions
   - Permission dialogs
   - Permission denied handling

## Screen Size Testing

### Test on Multiple Screen Sizes

```javascript
// Test utilities for screen sizes
export const SCREEN_SIZES = {
  small: { width: 320, height: 568 }, // iPhone SE
  medium: { width: 375, height: 667 }, // iPhone 8
  large: { width: 414, height: 896 }, // iPhone 11 Pro Max
  tablet: { width: 768, height: 1024 }, // iPad
};

// Mock Dimensions in tests
import { Dimensions } from 'react-native';

jest.mock('react-native', () => {
  const RN = jest.requireActual('react-native');
  return {
    ...RN,
    Dimensions: {
      get: jest.fn(() => ({ width: 375, height: 667 })),
    },
  };
});
```

### Responsive Design Tests

```javascript
describe('Responsive Design', () => {
  it('renders correctly on small screens', () => {
    Dimensions.get.mockReturnValue({ width: 320, height: 568 });
    const { getByText } = render(<Component />);
    expect(getByText('Content')).toBeTruthy();
  });

  it('renders correctly on large screens', () => {
    Dimensions.get.mockReturnValue({ width: 414, height: 896 });
    const { getByText } = render(<Component />);
    expect(getByText('Content')).toBeTruthy();
  });
});
```

## Device Capability Testing

### Camera Testing

```javascript
describe('Camera Functionality', () => {
  it('requests camera permission on iOS', async () => {
    Platform.OS = 'ios';
    const { requestCameraPermissionsAsync } = require('expo-image-picker');
    
    const result = await requestCameraPermissionsAsync();
    expect(result.status).toBe('granted');
  });

  it('requests camera permission on Android', async () => {
    Platform.OS = 'android';
    const { requestCameraPermissionsAsync } = require('expo-image-picker');
    
    const result = await requestCameraPermissionsAsync();
    expect(result.status).toBe('granted');
  });
});
```

### Location Testing

```javascript
describe('Location Services', () => {
  it('requests location permission', async () => {
    const { requestForegroundPermissionsAsync } = require('expo-location');
    
    const result = await requestForegroundPermissionsAsync();
    expect(result.status).toBe('granted');
  });
});
```

## Platform-Specific Component Tests

### iOS-Specific Components

```javascript
describe('iOS-Specific Features', () => {
  it('uses iOS-style picker', () => {
    Platform.OS = 'ios';
    const { getByTestId } = render(<DatePicker />);
    expect(getByTestId('ios-picker')).toBeTruthy();
  });
});
```

### Android-Specific Components

```javascript
describe('Android-Specific Features', () => {
  it('uses Android-style picker', () => {
    Platform.OS = 'android';
    const { getByTestId } = render(<DatePicker />);
    expect(getByTestId('android-picker')).toBeTruthy();
  });
});
```

## Device-Specific Test Utilities

```javascript
// testUtils/deviceHelpers.js
export const mockPlatform = (platform) => {
  jest.mock('react-native', () => {
    const RN = jest.requireActual('react-native');
    return {
      ...RN,
      Platform: {
        OS: platform,
        select: jest.fn((dict) => dict[platform]),
        Version: platform === 'ios' ? '15.0' : '31',
      },
    };
  });
};

export const mockScreenSize = (width, height) => {
  jest.mock('react-native', () => {
    const RN = jest.requireActual('react-native');
    return {
      ...RN,
      Dimensions: {
        get: jest.fn(() => ({ width, height })),
      },
    };
  });
};
```

## Testing Checklist

### iOS Checklist

- [ ] App launches on iOS
- [ ] Safe area handled correctly
- [ ] Notch/status bar respected
- [ ] Haptic feedback works
- [ ] Native navigation works
- [ ] Permissions requested correctly
- [ ] Camera works
- [ ] Photo library access works
- [ ] Push notifications work
- [ ] App Store submission requirements met

### Android Checklist

- [ ] App launches on Android
- [ ] Back button works correctly
- [ ] Material Design components render
- [ ] Runtime permissions work
- [ ] Camera works
- [ ] File system access works
- [ ] Push notifications work
- [ ] Play Store submission requirements met

### Cross-Platform Checklist

- [ ] App works on both iOS and Android
- [ ] UI adapts to screen sizes
- [ ] Navigation works on both platforms
- [ ] Offline mode works on both
- [ ] Data sync works on both
- [ ] Performance acceptable on both

## CI/CD Integration

### GitHub Actions for Device Testing

```yaml
name: Device-Specific Tests

on:
  pull_request:
    branches: [main]

jobs:
  ios-tests:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: cd mobile && npm install
      - run: cd mobile && npm run test:ios

  android-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - uses: actions/setup-java@v3
      - run: cd mobile && npm install
      - run: cd mobile && npm run test:android
```

## Best Practices

1. **Test on Real Devices**
   - Simulators/emulators are good for development
   - Real devices catch platform-specific issues

2. **Test Multiple Screen Sizes**
   - Small phones
   - Large phones
   - Tablets

3. **Test Different OS Versions**
   - Latest iOS/Android
   - Previous major versions
   - Minimum supported versions

4. **Platform-Specific Features**
   - Test iOS-specific features on iOS
   - Test Android-specific features on Android
   - Test cross-platform features on both

5. **Performance Testing**
   - Test on lower-end devices
   - Monitor memory usage
   - Check frame rates

## Resources

- [React Native Platform-Specific Code](https://reactnative.dev/docs/platform-specific-code)
- [Expo Device APIs](https://docs.expo.dev/versions/latest/)
- [Detox Device Testing](https://wix.github.io/Detox/docs/guide/running-on-devices)

