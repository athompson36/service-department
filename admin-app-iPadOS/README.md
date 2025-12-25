# Service Department Admin - iPadOS Native App

This is the native iPadOS version of the Service Department Admin app, built with SwiftUI.

## Project Structure

```
ServiceDepartmentAdmin/
├── ServiceDepartmentAdminApp.swift    # Main app entry point
├── Views/
│   ├── LoginView.swift                # Login screen
│   ├── MainView.swift                 # Main navigation
│   ├── DashboardView.swift            # Dashboard
│   ├── JobsView.swift                 # Jobs list
│   ├── CustomersView.swift            # Customers list
│   ├── EmployeesView.swift            # Employees list
│   └── [20+ more admin views]         # Full admin feature set
├── Services/
│   ├── AuthenticationManager.swift    # Auth state management
│   └── APIService.swift               # API client
└── Utils/
    └── KeychainService.swift           # Secure storage (iPadOS-specific)
```

## Setup

### Quick Start (with XcodeGen)

```bash
cd admin-app-iPadOS
./create-xcode-project.sh
```

### Manual Setup

1. Open Xcode
2. File → New → Project
3. Select "iOS" → "App"
4. Product Name: `ServiceDepartmentAdmin`
5. Interface: SwiftUI
6. Language: Swift
7. Save in: `admin-app-iPadOS/` directory
8. Follow detailed instructions in `SETUP.md`

## Features

- ✅ Native iPadOS UI with SwiftUI
- ✅ Username/password authentication with JWT tokens
- ✅ Secure credential storage with Keychain (separate from macOS)
- ✅ Navigation optimized for iPad
- ✅ Full admin feature set (same as macOS version)
- ✅ API integration ready
- ✅ Local network access configured

## Differences from macOS Version

| Feature | macOS | iPadOS |
|---------|-------|--------|
| **Platform** | macOS 14.0+ | iPadOS 17.0+ |
| **Bundle ID** | `com.servicedepartment.admin` | `com.servicedepartment.admin.ipados` |
| **Keychain** | Separate storage | Separate storage |
| **UI** | Desktop navigation | iPad-optimized navigation |
| **Target** | Mac only | iPad only |

## Building

1. Open `ServiceDepartmentAdmin.xcodeproj` in Xcode
2. Select your development team in Signing & Capabilities
3. Select an iPad simulator or device
4. Build and run (⌘R)

## API Configuration

The app connects to `http://192.168.4.100:4000/api/v1` by default. Make sure:
- The backend server is running
- You have a valid user account (email/password)
- App Transport Security is configured (already done in Info.plist)

## Code Sharing

Currently, the iPadOS and macOS versions share the same Swift source code. Future enhancements could include:
- Shared framework for common code
- Platform-specific UI adaptations
- Unified build system

## Next Steps

- Implement full CRUD operations for Jobs, Customers, Employees
- Add dashboard analytics
- Implement settings management
- Add error handling and retry logic
- Add offline support
- Consider creating shared framework for code reuse



