//
//  AuthenticationManager.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import Foundation
import SwiftUI

struct User: Codable {
    let id: String
    let email: String
    let name: String
    let role: String
}

struct LoginResponse: Codable {
    let data: LoginData
    let message: String?
}

struct LoginData: Codable {
    let id: String
    let email: String
    let name: String
    let role: String
    let token: String
}

@MainActor
class AuthenticationManager: ObservableObject {
    @Published var isAuthenticated: Bool = false
    @Published var user: User?
    @Published var apiBaseUrl: String = "http://192.168.4.100:4000/api/v1"
    
    private let keychain = KeychainService.shared
    
    init() {
        loadStoredCredentials()
    }
    
    func login(email: String, password: String, baseUrl: String? = nil) async throws {
        let url = baseUrl ?? self.apiBaseUrl
        self.apiBaseUrl = url
        
        // Prepare login request
        let loginURL = url.replacingOccurrences(of: "/api/v1", with: "/api/v1/auth/login")
        guard let requestURL = URL(string: loginURL) else {
            throw AuthenticationError.invalidURL
        }
        
        var request = URLRequest(url: requestURL)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        
        let loginBody: [String: String] = [
            "email": email,
            "password": password
        ]
        
        request.httpBody = try JSONSerialization.data(withJSONObject: loginBody)
        
        // Perform login request
        let (data, response) = try await URLSession.shared.data(for: request)
        
        guard let httpResponse = response as? HTTPURLResponse else {
            throw AuthenticationError.networkError
        }
        
        guard (200...299).contains(httpResponse.statusCode) else {
            if let errorData = try? JSONDecoder().decode(APIErrorResponse.self, from: data) {
                throw AuthenticationError.serverError(errorData.error.message)
            }
            throw AuthenticationError.invalidCredentials
        }
        
        // Decode response
        let loginResponse = try JSONDecoder().decode(LoginResponse.self, from: data)
        
        // Store credentials
        try keychain.store(loginResponse.data.token, forKey: "jwtToken")
        try keychain.store(url, forKey: "apiBaseUrl")
        try keychain.store(email, forKey: "userEmail")
        
        // Store user info
        let user = User(
            id: loginResponse.data.id,
            email: loginResponse.data.email,
            name: loginResponse.data.name,
            role: loginResponse.data.role
        )
        
        // Update API service
        APIService.shared.configure(baseURL: url, jwtToken: loginResponse.data.token)
        
        // Update state
        self.user = user
        self.isAuthenticated = true
    }
    
    func logout() {
        keychain.delete("jwtToken")
        keychain.delete("apiBaseUrl")
        keychain.delete("userEmail")
        self.user = nil
        self.isAuthenticated = false
        APIService.shared.clearConfiguration()
    }
    
    private func loadStoredCredentials() {
        if let token = keychain.retrieve("jwtToken"),
           let baseUrl = keychain.retrieve("apiBaseUrl") {
            self.apiBaseUrl = baseUrl
            APIService.shared.configure(baseURL: baseUrl, jwtToken: token)
            
            // Try to load user email for display
            if let email = keychain.retrieve("userEmail") {
                // We don't have full user info, but we can mark as authenticated
                // The app will fetch user info on first API call if needed
                self.isAuthenticated = true
            }
        }
    }
}

struct APIErrorResponse: Codable {
    let error: APIErrorDetail
}

struct APIErrorDetail: Codable {
    let code: String
    let message: String
}

enum AuthenticationError: LocalizedError {
    case invalidCredentials
    case invalidURL
    case networkError
    case serverError(String)
    
    var errorDescription: String? {
        switch self {
        case .invalidCredentials:
            return "Invalid email or password"
        case .invalidURL:
            return "Invalid server URL"
        case .networkError:
            return "Network error. Please check your connection."
        case .serverError(let message):
            return message
        }
    }
}

