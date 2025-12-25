//
//  SettingsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct SettingsView: View {
    @EnvironmentObject var authManager: AuthenticationManager
    @EnvironmentObject var themeManager: ThemeManager
    @State private var apiBaseUrl: String = ""
    @State private var showLogoutConfirmation = false
    
    var body: some View {
        NavigationStack {
            Form {
                Section("Server Configuration") {
                    TextField("Server URL", text: $apiBaseUrl)
                        .disabled(true)
                }
                
                Section("Appearance") {
                    NavigationLink("Theme") {
                        ThemePickerView()
                    }
                }
                
                Section("Account") {
                    if let user = authManager.user {
                        HStack {
                            Text("Name")
                            Spacer()
                            Text(user.name)
                                .foregroundColor(.secondary)
                        }
                        HStack {
                            Text("Email")
                            Spacer()
                            Text(user.email)
                                .foregroundColor(.secondary)
                        }
                        HStack {
                            Text("Role")
                            Spacer()
                            Text(user.role.capitalized)
                                .foregroundColor(.secondary)
                        }
                    }
                    
                    Button("Logout") {
                        showLogoutConfirmation = true
                    }
                    .foregroundColor(.red)
                }
            }
            .navigationTitle("Settings")
            .onAppear {
                apiBaseUrl = authManager.apiBaseUrl
            }
            .alert("Logout", isPresented: $showLogoutConfirmation) {
                Button("Cancel", role: .cancel) { }
                Button("Logout", role: .destructive) {
                    authManager.logout()
                }
            } message: {
                Text("Are you sure you want to logout?")
            }
        }
    }
}

#Preview {
    SettingsView()
}

