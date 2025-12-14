# Starting iOS Simulator

## Problem
Expo is trying to use an invalid simulator device ID: `27E51F32-365E-42EC-B992-0D8C969DC06F`

## Solution Options

### Option 1: Start Expo without auto-launching simulator
```bash
npx expo start
```
Then press `i` to open iOS simulator when ready, or scan QR code with Expo Go app.

### Option 2: Boot a valid simulator first
```bash
# List available simulators
xcrun simctl list devices available

# Boot a specific simulator (e.g., iPhone 17 Pro)
xcrun simctl boot "iPhone 17 Pro"

# Then start Expo
npx expo start --ios
```

### Option 3: Use a specific device name
```bash
npx expo start --ios --device "iPhone 17 Pro"
```

### Option 4: Clear Expo cache and try again
```bash
npx expo start --clear
```

## Recommended Approach
1. Start Expo without iOS flag: `npx expo start`
2. When Metro bundler is ready, press `i` to open iOS simulator
3. This lets Expo automatically find and use an available simulator

## If Simulator Won't Boot
```bash
# List all devices
xcrun simctl list devices

# Erase and boot a device
xcrun simctl erase "iPhone 17 Pro"
xcrun simctl boot "iPhone 17 Pro"

# Or create a new device
xcrun simctl create "My iPhone" "iPhone 17 Pro" "iOS17.5"
```
