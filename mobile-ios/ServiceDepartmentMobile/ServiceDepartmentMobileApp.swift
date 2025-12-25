//
//  ServiceDepartmentMobileApp.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

@main
struct ServiceDepartmentMobileApp: App {
    @StateObject private var authManager = AuthenticationManager()
    
    var body: some Scene {
        WindowGroup {
            if authManager.isAuthenticated {
                MainTabView()
                    .environmentObject(authManager)
            } else {
                LoginView()
                    .environmentObject(authManager)
            }
        }
    }
}


