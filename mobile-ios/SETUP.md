# Setting Up the iOS Mobile App in Xcode

Since manually creating Xcode project files is complex, here's the recommended approach:

## Option 1: Create Project in Xcode (Recommended)

1. Open Xcode
2. File → New → Project
3. Select "iOS" → "App"
4. Product Name: `ServiceDepartmentMobile`
5. Interface: SwiftUI
6. Language: Swift
7. Save location: Choose the `mobile-ios` directory
8. Click "Create"

9. Replace the generated files with the files in `ServiceDepartmentMobile/`:
   - Copy all Swift files from `ServiceDepartmentMobile/` to the Xcode project
   - Make sure to add them to the target

10. Update the project settings:
    - Bundle Identifier: `com.servicedepartment.mobile`
    - Deployment Target: iOS 17.0
    - Add the Info.plist file to the project
    - Configure App Transport Security in Info.plist (already included)

## Option 2: Use XcodeGen (If Available)

If you have XcodeGen installed:

```bash
cd mobile-ios
xcodegen generate
open ServiceDepartmentMobile.xcodeproj
```

## Project Structure

The project should have:
- `ServiceDepartmentMobileApp.swift` - Main app
- `Views/` - All SwiftUI views
- `Services/` - API and authentication services
- `Utils/` - Utility classes (Keychain)

## Building

1. Select your development team in Signing & Capabilities
2. Select a simulator or connected device
3. Build and run (⌘R)

## Testing

The app will connect to `http://192.168.4.100:4000/api/v1` by default. Make sure:
- The backend server is running
- You have a valid API key
- App Transport Security is configured (already done in Info.plist)


