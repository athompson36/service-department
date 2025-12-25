//
//  ServiceDepartmentAdminApp.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

@main
struct ServiceDepartmentAdminApp: App {
    @StateObject private var authManager = AuthenticationManager()
    @StateObject private var themeManager = ThemeManager()
    
    var body: some Scene {
        WindowGroup {
            if authManager.isAuthenticated {
                MainView()
                    .environmentObject(authManager)
                    .environmentObject(themeManager)
                    .appTheme(themeManager.current)
            } else {
                LoginView()
                    .environmentObject(authManager)
                    .environmentObject(themeManager)
                    .appTheme(themeManager.current)
            }
        }
        .windowStyle(.automatic)
        .defaultSize(width: 1200, height: 800)
    }
}

