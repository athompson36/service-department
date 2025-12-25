# Service Department Mobile - iOS/WatchOS App

Native iOS and WatchOS app for The Service Department, built with SwiftUI.

## Project Structure

```
mobile-app-iOS/
├── ServiceDepartmentMobile/
│   ├── ServiceDepartmentMobileApp.swift   # Main iOS app entry point
│   ├── Views/
│   │   ├── LoginView.swift                # Login screen
│   │   ├── MainTabView.swift              # Tab navigation
│   │   ├── HomeView.swift                 # Home dashboard
│   │   ├── JobsView.swift                 # Jobs list and details
│   │   ├── CustomersView.swift            # Customers list and details
│   │   └── SettingsView.swift             # Settings and logout
│   ├── Services/
│   │   ├── APIService.swift               # API client (shared with macOS)
│   │   └── AuthenticationManager.swift   # Auth state management
│   └── Utils/
│       └── KeychainService.swift          # Secure storage
└── ServiceDepartmentMobile Watch App/
    ├── ServiceDepartmentMobileWatchApp.swift  # WatchOS app entry
    └── Views/
        └── WatchHomeView.swift            # Watch home screen
```

## Setup

1. Open Xcode
2. File → New → Project
3. Select "iOS" → "App"
4. Product Name: `ServiceDepartmentMobile`
5. Interface: SwiftUI
6. Language: Swift
7. Save location: Choose the `mobile-app-iOS` directory
8. Click "Create"

9. Add Watch App:
   - File → New → Target
   - Select "watchOS" → "App"
   - Product Name: `ServiceDepartmentMobile Watch App`
   - Click "Finish"

10. Replace generated files with the files in this directory:
    - Copy all Swift files to the Xcode project
    - Make sure to add them to the appropriate targets

11. Update project settings:
    - Bundle Identifier: `com.servicedepartment.mobile`
    - Deployment Target: iOS 17.0, watchOS 10.0
    - Configure App Transport Security in Info.plist

## Features

### iOS App
- ✅ Native iOS UI with SwiftUI
- ✅ Username/password authentication with JWT tokens
- ✅ Secure credential storage with Keychain
- ✅ Tab-based navigation (Home, Jobs, Customers, Settings)
- ✅ Pull-to-refresh support
- ✅ Search functionality
- ✅ Job and customer management

### WatchOS App
- ✅ Companion watch app
- ✅ Quick job count display
- ✅ Lightweight interface for watch

## API Configuration

The app connects to `http://192.168.4.100:4000/api/v1` by default. Make sure:
- The backend server is running
- You have a valid user account (email/password)
- App Transport Security is configured

## Building

1. Select your development team in Signing & Capabilities
2. Select a simulator or connected device
3. Build and run (⌘R)

## Differences from macOS Admin App

- **Platform**: iOS/WatchOS instead of macOS
- **UI**: Mobile-optimized views with tab navigation
- **Features**: Focused on field operations (jobs, customers) rather than full admin dashboard
- **Bundle ID**: `com.servicedepartment.mobile` vs `com.servicedepartment.admin.macos`

