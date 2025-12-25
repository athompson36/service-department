# Recreate Xcode Project (If Corrupted)

If the Xcode project file is corrupted and Xcode can't open it, here's how to recreate it:

## Quick Fix: Let Xcode Auto-Fix

1. **Try opening in Xcode first:**
   ```bash
   cd admin-app-ios
   open ServiceDepartmentAdmin.xcodeproj
   ```

2. **If Xcode shows an error dialog:**
   - Click "Fix" or "Repair" if offered
   - Xcode will often auto-fix project file issues

3. **If Xcode opens but shows warnings:**
   - Go to File → Project Settings
   - Let Xcode validate and fix the project

## Option 1: Create New Project in Xcode (Recommended)

1. **Open Xcode**
2. **File → New → Project**
3. **Select "macOS" → "App"**
4. **Configure:**
   - Product Name: `ServiceDepartmentAdmin`
   - Interface: **SwiftUI**
   - Language: **Swift**
   - Save location: `admin-app-ios` directory (replace existing if needed)
5. **Click "Create"**

6. **Delete the default files:**
   - Delete `ContentView.swift` (if created)
   - Delete `ServiceDepartmentAdminApp.swift` (we have our own)

7. **Add existing files:**
   - Right-click on project in navigator
   - "Add Files to ServiceDepartmentAdmin..."
   - Navigate to `ServiceDepartmentAdmin/` folder
   - Select **ALL** Swift files:
     - `ServiceDepartmentAdminApp.swift`
     - All files in `Views/` folder (25 files)
     - All files in `Services/` folder (2 files)
     - All files in `Utils/` folder (1 file)
   - **Important:**
     - ✅ Uncheck "Copy items if needed" (files are already in place)
     - ✅ Check "Add to targets: ServiceDepartmentAdmin"
   - Click "Add"

8. **Configure project settings:**
   - Select project in navigator
   - Select target "ServiceDepartmentAdmin"
   - **General tab:**
     - Bundle Identifier: `com.servicedepartment.admin`
     - Deployment: macOS 14.0
   - **Signing & Capabilities:**
     - For Debug: Uncheck "Automatically manage signing" (to avoid keychain prompts)
     - Set Code Signing Identity to "Don't Code Sign" for Debug
   - **Build Settings:**
     - Swift Language Version: Swift 5

9. **Add entitlements file:**
   - If you need entitlements, add `ServiceDepartmentAdmin.entitlements` to the project
   - Or leave it empty for Debug builds

10. **Build and test:**
    - Press ⌘B to build
    - Should build without errors

## Option 2: Use XcodeGen (If Installed)

If you have XcodeGen installed, create a `project.yml`:

```yaml
name: ServiceDepartmentAdmin
options:
  bundleIdPrefix: com.servicedepartment
  deploymentTarget:
    macOS: "14.0"
targets:
  ServiceDepartmentAdmin:
    type: application
    platform: macos
    sources:
      - path: ServiceDepartmentAdmin
    settings:
      PRODUCT_BUNDLE_IDENTIFIER: com.servicedepartment.admin
      CODE_SIGN_IDENTITY: "-"
      CODE_SIGNING_REQUIRED: NO
      CODE_SIGNING_ALLOWED: NO
```

Then run:
```bash
cd admin-app-ios
xcodegen generate
open ServiceDepartmentAdmin.xcodeproj
```

## All Files Are Ready

✅ All 29 Swift files are created and ready
✅ All views are implemented
✅ All services are complete
✅ All models are defined

You just need to add them to a new Xcode project if the current one is corrupted.

## After Recreating

1. Build the project (⌘B)
2. Run the app (⌘R)
3. Test login and navigation

The project should work perfectly once the files are properly added to Xcode.

