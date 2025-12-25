//
//  LoginView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

fileprivate extension View {
#if os(iOS) || os(tvOS)
    @ViewBuilder
    func noAutoCap() -> some View {
        if #available(iOS 15.0, tvOS 15.0, *) {
            self.textInputAutocapitalization(.never)
        } else {
            self.autocapitalization(.none)
        }
    }
#else
    @ViewBuilder
    func noAutoCap() -> some View { self }
#endif
}

struct LoginView: View {
    @EnvironmentObject var authManager: AuthenticationManager
    @State private var email: String = ""
    @State private var password: String = ""
    @State private var apiBaseUrl: String = "http://192.168.4.100:4000/api/v1"
    @State private var isLoading: Bool = false
    @State private var errorMessage: String?
    
    var body: some View {
        VStack(spacing: 24) {
            Image(systemName: "building.2")
                .font(.system(size: 64))
                .foregroundColor(.blue)
            
            Text("Service Department Admin")
                .font(.largeTitle)
                .fontWeight(.bold)
            
            Text("Sign in to your account")
                .font(.subheadline)
                .foregroundColor(.secondary)
            
            VStack(alignment: .leading, spacing: 12) {
                Text("Server URL")
                    .font(.headline)
                
                TextField("Server URL", text: $apiBaseUrl)
                    .textFieldStyle(.roundedBorder)
                    .textContentType(.URL)
                    .autocorrectionDisabled(true)
                    .noAutoCap()
                
                Text("Email")
                    .font(.headline)
                
                TextField("Enter your email", text: $email)
                    .textFieldStyle(.roundedBorder)
                    .autocorrectionDisabled(true)
                    .noAutoCap()
                    #if os(iOS) || os(tvOS)
                    .textContentType(UIKit.UITextContentType.emailAddress)
                    .keyboardType(UIKeyboardType.emailAddress)
                    #endif
                
                Text("Password")
                    .font(.headline)
                
                SecureField("Enter your password", text: $password)
                    .textFieldStyle(.roundedBorder)
                    .textContentType(.password)
                    .autocorrectionDisabled(true)
                    .noAutoCap()
            }
            .padding(.horizontal, 40)
            
            if let error = errorMessage {
                VStack(alignment: .leading, spacing: 8) {
                    Text(error)
                        .foregroundColor(.red)
                        .font(.caption)
                    
                    if error.contains("Local network access") || error.contains("local network permission") {
                        Text("To fix: System Settings → Privacy & Security → Local Network → Enable Service Department Admin")
                            .foregroundColor(.secondary)
                            .font(.caption2)
                            .padding(.top, 4)
                    }
                }
                .padding(.horizontal)
            }
            
            Button(action: handleLogin) {
                if isLoading {
                    ProgressView()
                        .progressViewStyle(.circular)
                } else {
                    Text("Sign In")
                        .fontWeight(.semibold)
                }
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .disabled(isLoading || email.isEmpty || password.isEmpty || apiBaseUrl.isEmpty)
        }
        .frame(maxWidth: 500)
        .padding(40)
    }
    
    private func handleLogin() {
        isLoading = true
        errorMessage = nil
        
        Task {
            do {
                try await authManager.login(email: email, password: password, baseUrl: apiBaseUrl)
            } catch {
                errorMessage = error.localizedDescription
            }
            isLoading = false
        }
    }
}

#Preview {
    LoginView()
        .environmentObject(AuthenticationManager())
}

