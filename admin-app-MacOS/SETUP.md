# Setting Up the macOS Admin App in Xcode

Since manually creating Xcode project files is complex, here's the recommended approach:

## Option 1: Create Project in Xcode (Recommended)

1. Open Xcode
2. File → New → Project
3. Select "macOS" → "App"
4. Product Name: `ServiceDepartmentAdmin`
5. Interface: SwiftUI
6. Language: Swift
7. Save location: Choose the `admin-app-ios` directory
8. Click "Create"

9. Replace the generated files with the files in `ServiceDepartmentAdmin/`:
   - Copy all Swift files from `ServiceDepartmentAdmin/` to the Xcode project
   - Make sure to add them to the target

10. Update the project settings:
    - Bundle Identifier: `com.servicedepartment.admin`
    - Deployment Target: macOS 14.0
    - Add the entitlements file to the project

## Option 2: Use XcodeGen (If Available)

If you have XcodeGen installed:

```bash
cd admin-app-ios
xcodegen generate
open ServiceDepartmentAdmin.xcodeproj
```

## Project Structure

The project should have:
- `ServiceDepartmentAdminApp.swift` - Main app
- `Views/` - All SwiftUI views
- `Services/` - API and authentication services
- `Utils/` - Utility classes (Keychain)

## Building

1. Select your development team in Signing & Capabilities
2. Build and run (⌘R)

