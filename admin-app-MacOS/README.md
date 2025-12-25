# Service Department Admin - macOS Native App

This is the native macOS version of the Service Department Admin app, built with SwiftUI.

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
│   └── SettingsView.swift             # Settings
├── Services/
│   ├── AuthenticationManager.swift    # Auth state management
│   └── APIService.swift               # API client
└── Utils/
    └── KeychainService.swift           # Secure storage
```

## Setup

1. Open `ServiceDepartmentAdmin.xcodeproj` in Xcode
2. Select your development team in Signing & Capabilities
3. Build and run (⌘R)

## Features

- ✅ Native macOS UI with SwiftUI
- ✅ Username/password authentication with JWT tokens
- ✅ Secure credential storage with Keychain
- ✅ Navigation with NavigationSplitView
- ✅ API integration ready

## Next Steps

- Implement full CRUD operations for Jobs, Customers, Employees
- Add dashboard analytics
- Implement settings management
- Add error handling and retry logic
- Add offline support

