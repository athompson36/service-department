//
//  LoginView.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

struct LoginView: View {
    @EnvironmentObject var authManager: AuthenticationManager
    @State private var email: String = ""
    @State private var password: String = ""
    @State private var apiBaseUrl: String = "http://192.168.4.100:4000/api/v1"
    @State private var isLoading = false
    @State private var errorMessage: String?
    
    var body: some View {
        NavigationView {
            Form {
                Section(header: Text("Server Configuration")) {
                    TextField("Server URL", text: $apiBaseUrl)
                        .textContentType(.URL)
                        .autocorrectionDisabled(true)
                        .autocapitalization(.none)
                }
                
                Section(header: Text("Account")) {
                    TextField("Email", text: $email)
                        .textContentType(.emailAddress)
                        .autocorrectionDisabled(true)
                        .autocapitalization(.none)
                        .keyboardType(.emailAddress)
                    
                    SecureField("Password", text: $password)
                        .textContentType(.password)
                        .autocorrectionDisabled(true)
                        .autocapitalization(.none)
                }
                
                if let error = errorMessage {
                    Section {
                        Text(error)
                            .foregroundColor(.red)
                            .font(.caption)
                    }
                }
                
                Section {
                    Button(action: handleLogin) {
                        HStack {
                            if isLoading {
                                ProgressView()
                                    .progressViewStyle(CircularProgressViewStyle())
                            }
                            Text("Sign In")
                        }
                    }
                    .disabled(isLoading || email.isEmpty || password.isEmpty || apiBaseUrl.isEmpty)
                }
            }
            .navigationTitle("Service Department")
        }
    }
    
    private func handleLogin() {
        isLoading = true
        errorMessage = nil
        
        Task {
            do {
                try await authManager.login(email: email, password: password, baseUrl: apiBaseUrl)
            } catch {
                errorMessage = "Login failed: \(error.localizedDescription)"
            }
            isLoading = false
        }
    }
}

