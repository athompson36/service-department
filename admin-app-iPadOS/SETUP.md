# Setting Up the iPadOS Admin App Xcode Project

This guide will help you create the Xcode project for the iPadOS admin app.

## Option 1: Using XcodeGen (Recommended if installed)

If you have [XcodeGen](https://github.com/yonaskolb/XcodeGen) installed:

```bash
cd admin-app-iPadOS
xcodegen generate
open ServiceDepartmentAdmin.xcodeproj
```

The `project.yml` file is already configured with:
- iPadOS app target (iPad only)
- All source files from macOS version
- Info.plist configurations
- Network permissions for local server

## Option 2: Manual Setup in Xcode

If you don't have XcodeGen, follow these steps:

### Step 1: Create iPadOS App Project

1. Open Xcode
2. File → New → Project
3. Select **"iOS"** → **"App"**
4. Configure:
   - Product Name: `ServiceDepartmentAdmin`
   - Team: (Select your team or leave blank)
   - Organization Identifier: `com.servicedepartment`
   - Interface: **SwiftUI**
   - Language: **Swift**
   - Storage: None (we'll use Keychain)
   - Include Tests: (Optional)
5. Save location: Choose the `admin-app-iPadOS/` directory
6. Click **"Create"**

### Step 2: Configure for iPad Only

1. Select the project in navigator
2. Select target "ServiceDepartmentAdmin"
3. Go to **General** tab:
   - **Supported Destinations**: Uncheck iPhone, keep only iPad
   - Or in **Build Settings** → Search for "TARGETED_DEVICE_FAMILY" → Set to `2` (iPad only)
   - Bundle Identifier: `com.servicedepartment.admin.ipados`
   - Deployment Target: **iOS 17.0**

### Step 3: Add Existing Source Files

1. In Xcode, right-click on the project in the navigator
2. Select **"Add Files to ServiceDepartmentAdmin..."**
3. Navigate to `admin-app-iPadOS/ServiceDepartmentAdmin/`
4. Select these folders/files:
   - `Services/` folder
   - `Utils/` folder
   - `Views/` folder
   - `ServiceDepartmentAdminApp.swift`
   - `Assets.xcassets/` folder (if you want to use the same icons)
5. **Important**: 
   - Uncheck **"Copy items if needed"** (files are already in the right place)
   - Check **"Add to targets: ServiceDepartmentAdmin"**
   - Click **"Add"**

### Step 4: Replace Generated Files

1. Delete the auto-generated `ContentView.swift` if it exists
2. Make sure `ServiceDepartmentAdminApp.swift` is set as the main entry point:
   - Select the project in navigator
   - Select target "ServiceDepartmentAdmin"
   - Go to **Build Settings** → Search for "Info.plist"
   - Set **Info.plist File** to: `ServiceDepartmentAdmin/Info.plist`

### Step 5: Configure Info.plist

1. Replace the generated `Info.plist` with the one from `ServiceDepartmentAdmin/Info.plist`
2. Or manually add these keys:
   - `NSAppTransportSecurity` with local network exceptions
   - `NSLocalNetworkUsageDescription`
   - `NSBonjourServices`
   - `UISupportedInterfaceOrientations` (all orientations for iPad)

### Step 6: Configure Project Settings

1. Select the project in navigator
2. Select target **"ServiceDepartmentAdmin"**:
   - **General**:
     - Bundle Identifier: `com.servicedepartment.admin.ipados`
     - Deployment Target: **iOS 17.0**
     - Supported Destinations: **iPad only**
   - **Signing & Capabilities**:
     - For development, you can disable code signing or select your team
   - **Build Settings**:
     - Swift Language Version: Swift 5.9
     - TARGETED_DEVICE_FAMILY: `2` (iPad only)

### Step 7: Update Keychain Service Identifier

The `KeychainService.swift` file has been updated to use a unique service identifier:
- iPadOS: `com.servicedepartment.admin.ipados`
- macOS: `com.servicedepartment.admin`

This ensures credentials are stored separately for each platform.

### Step 8: Build and Run

1. Select an iPad simulator or device
2. Press **⌘B** to build
3. Press **⌘R** to run

## Differences from macOS Version

| Feature | macOS | iPadOS |
|---------|-------|--------|
| Bundle ID | `com.servicedepartment.admin` | `com.servicedepartment.admin.ipados` |
| Keychain Service | `com.servicedepartment.admin` | `com.servicedepartment.admin.ipados` |
| Platform | macOS 14.0+ | iPadOS 17.0+ |
| UI Adaptations | Desktop navigation | iPad-optimized navigation |
| Entitlements | macOS sandbox | iOS capabilities |

## Verification Checklist

- [ ] iPadOS app target builds successfully
- [ ] All Swift files are added to the target
- [ ] Info.plist is configured correctly
- [ ] Network permissions are set for local server access
- [ ] App launches and shows login screen on iPad simulator
- [ ] Keychain service uses unique identifier
- [ ] App is configured for iPad only (not iPhone)

## Troubleshooting

### "Cannot find in scope" errors
- Make sure all Swift files are added to the target
- Check that `ServiceDepartmentAdminApp.swift` has `@main` attribute

### Network connection errors
- Verify `Info.plist` has `NSAppTransportSecurity` configured
- Check that `NSLocalNetworkUsageDescription` is set
- Ensure backend server is running at `http://192.168.4.100:4000`

### App shows on iPhone simulator
- Verify `TARGETED_DEVICE_FAMILY` is set to `2` (iPad only)
- Check Build Settings → Supported Destinations

### Keychain conflicts with macOS app
- Verify `KeychainService.swift` uses `com.servicedepartment.admin.ipados`
- Each platform should have its own keychain service identifier

## Next Steps

After the project is set up:
1. Test login functionality
2. Verify API connectivity
3. Test iPad-specific UI adaptations
4. Configure code signing for device deployment
5. Consider sharing code with macOS version via a shared framework (future enhancement)



