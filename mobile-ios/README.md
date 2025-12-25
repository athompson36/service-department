# Service Department Mobile - iOS Native App

This is the native iOS version of the Service Department Mobile app, built with SwiftUI.

## Project Structure

```
ServiceDepartmentMobile/
├── ServiceDepartmentMobileApp.swift   # Main app entry point
├── Views/
│   ├── LoginView.swift                # Login screen
│   ├── MainTabView.swift              # Tab navigation
│   ├── HomeView.swift                 # Home dashboard
│   ├── JobsView.swift                 # Jobs list
│   ├── JobDetailView.swift            # Job details
│   ├── CustomersView.swift            # Customers list
│   └── CustomerDetailView.swift       # Customer details
├── Services/
│   ├── AuthenticationManager.swift   # Auth state management
│   └── APIService.swift               # API client
└── Utils/
    └── KeychainService.swift          # Secure storage
```

## Setup

1. Open `ServiceDepartmentMobile.xcodeproj` in Xcode
2. Select your development team in Signing & Capabilities
3. Select a simulator or connected device
4. Build and run (⌘R)

## Features

- ✅ Native iOS UI with SwiftUI
- ✅ API key authentication
- ✅ Secure credential storage with Keychain
- ✅ Tab-based navigation
- ✅ Pull-to-refresh support
- ✅ API integration ready

## Next Steps

- Implement full CRUD operations for Jobs and Customers
- Add create/edit forms
- Implement offline support
- Add push notifications
- Add voice recording features
- Add photo/document picker integration


