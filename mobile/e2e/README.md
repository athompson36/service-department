# E2E Tests for Mobile App

## Setup

### iOS

1. Install dependencies:
```bash
npm install --save-dev detox
```

2. Install Apple Simulator utils:
```bash
brew tap wix/brew
brew install applesimutils
```

3. Build iOS app:
```bash
cd ios
pod install
cd ..
```

### Android

1. Install dependencies:
```bash
npm install --save-dev detox
```

2. Install Android SDK and create emulator

3. Build Android app:
```bash
cd android
./gradlew assembleDebug
cd ..
```

## Running Tests

### iOS
```bash
detox test --configuration ios.sim.debug
```

### Android
```bash
detox test --configuration android.emu.debug
```

### Both platforms
```bash
detox test
```

## Test Files

- `job-workflow.e2e.js` - Job management workflow
- `customer-workflow.e2e.js` - Customer management workflow
- `offline-workflow.e2e.js` - Offline functionality and sync

## Test IDs

Tests use `testID` props on React Native components. Ensure components have appropriate test IDs:

```jsx
<TouchableOpacity testID="create-job-button">
  <Text>Create Job</Text>
</TouchableOpacity>
```

## Debugging

1. Use `detox test --debug` to run in debug mode
2. Use `detox test --loglevel trace` for detailed logs
3. Screenshots are saved on test failures
4. Use `await device.takeScreenshot('screenshot-name')` in tests

