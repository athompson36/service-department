# Setting Up the Mobile App Xcode Project

This guide will help you create the Xcode project for the iOS + WatchOS mobile app.

## Option 1: Using XcodeGen (Recommended if installed)

If you have [XcodeGen](https://github.com/yonaskolb/XcodeGen) installed:

```bash
cd mobile-app-iOS
xcodegen generate
open ServiceDepartmentMobile.xcodeproj
```

The `project.yml` file is already configured with:
- iOS app target (ServiceDepartmentMobile)
- WatchOS app target (ServiceDepartmentMobile Watch App)
- All source files
- Info.plist configurations
- Network permissions for local server

## Option 2: Manual Setup in Xcode

If you don't have XcodeGen, follow these steps:

### Step 1: Create iOS App Project

1. Open Xcode
2. File → New → Project
3. Select **"iOS"** → **"App"**
4. Configure:
   - Product Name: `ServiceDepartmentMobile`
   - Team: (Select your team or leave blank)
   - Organization Identifier: `com.servicedepartment`
   - Interface: **SwiftUI**
   - Language: **Swift**
   - Storage: None (we'll use Keychain)
   - Include Tests: (Optional)
5. Save location: Choose the `mobile-app-iOS/` directory
6. Click **"Create"**

### Step 2: Add Existing Source Files

1. In Xcode, right-click on the project in the navigator
2. Select **"Add Files to ServiceDepartmentMobile..."**
3. Navigate to `mobile-app-iOS/ServiceDepartmentMobile/`
4. Select these folders/files:
   - `Services/` folder
   - `Utils/` folder
   - `Views/` folder
   - `ServiceDepartmentMobileApp.swift`
5. **Important**: 
   - Uncheck **"Copy items if needed"** (files are already in the right place)
   - Check **"Add to targets: ServiceDepartmentMobile"**
   - Click **"Add"**

### Step 3: Replace Generated Files

1. Delete the auto-generated `ContentView.swift` if it exists
2. Make sure `ServiceDepartmentMobileApp.swift` is set as the main entry point:
   - Select the project in navigator
   - Select target "ServiceDepartmentMobile"
   - Go to **Build Settings** → Search for "Info.plist"
   - Set **Info.plist File** to: `ServiceDepartmentMobile/Info.plist`

### Step 4: Configure Info.plist

1. Replace the generated `Info.plist` with the one from `ServiceDepartmentMobile/Info.plist`
2. Or manually add these keys:
   - `NSAppTransportSecurity` with local network exceptions
   - `NSLocalNetworkUsageDescription`
   - `NSBonjourServices`

### Step 5: Add Watch App Target

1. File → New → Target
2. Select **"watchOS"** → **"App"**
3. Configure:
   - Product Name: `ServiceDepartmentMobile Watch App`
   - Interface: **SwiftUI**
   - Language: **Swift**
4. Click **"Finish"**

### Step 6: Add Watch App Source Files

1. Right-click on the project
2. Select **"Add Files to ServiceDepartmentMobile..."**
3. Navigate to `mobile-app-iOS/ServiceDepartmentMobile Watch App/`
4. Select:
   - `ServiceDepartmentMobileWatchApp.swift`
   - `Views/` folder
5. **Important**:
   - Uncheck **"Copy items if needed"**
   - Check **"Add to targets: ServiceDepartmentMobile Watch App"**
   - Click **"Add"**

### Step 7: Configure Watch App Info.plist

1. Replace the generated Watch app `Info.plist` with the one from `ServiceDepartmentMobile Watch App/Info.plist`
2. Or manually configure:
   - `WKApplication`: `true`
   - `WKCompanionAppBundleIdentifier`: `com.servicedepartment.mobile`
   - `WKWatchOnly`: `false`

### Step 8: Configure Project Settings

1. Select the project in navigator
2. Select target **"ServiceDepartmentMobile"**:
   - **General**:
     - Bundle Identifier: `com.servicedepartment.mobile`
     - Deployment Target: **iOS 17.0**
     - Supported Destinations: iPhone, iPad
   - **Signing & Capabilities**:
     - For development, you can disable code signing or select your team
3. Select target **"ServiceDepartmentMobile Watch App"**:
   - **General**:
     - Bundle Identifier: `com.servicedepartment.mobile.watchkitapp`
     - Deployment Target: **watchOS 10.0**
   - **Signing & Capabilities**:
     - Match the iOS app settings

### Step 9: Build and Run

1. Select a simulator or device
2. Press **⌘B** to build
3. Press **⌘R** to run

## Verification Checklist

- [ ] iOS app target builds successfully
- [ ] Watch app target builds successfully
- [ ] All Swift files are added to correct targets
- [ ] Info.plist files are configured correctly
- [ ] Network permissions are set for local server access
- [ ] App launches and shows login screen
- [ ] Watch app launches (if testing on device)

## Troubleshooting

### "Cannot find in scope" errors
- Make sure all Swift files are added to the correct target
- Check that `ServiceDepartmentMobileApp.swift` has `@main` attribute

### Network connection errors
- Verify `Info.plist` has `NSAppTransportSecurity` configured
- Check that `NSLocalNetworkUsageDescription` is set
- Ensure backend server is running at `http://192.168.4.100:4000`

### Watch app not appearing
- Verify Watch app target is added as dependency of iOS app
- Check bundle identifiers match (companion app ID)
- Ensure Watch app is selected in scheme when running

## Next Steps

After the project is set up:
1. Test login functionality
2. Verify API connectivity
3. Test Watch app functionality
4. Configure code signing for device deployment



