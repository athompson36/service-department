//
//  AuthenticationManager.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import Foundation
import SwiftUI

@MainActor
class AuthenticationManager: ObservableObject {
    @Published var isAuthenticated: Bool = false
    @Published var apiKey: String?
    @Published var apiBaseUrl: String?
    
    private let keychain = KeychainService.shared
    
    init() {
        loadStoredCredentials()
    }
    
    func login(apiKey: String, baseUrl: String) async throws {
        // Store credentials
        try keychain.store(apiKey, forKey: "apiKey")
        try keychain.store(baseUrl, forKey: "apiBaseUrl")
        
        // Update API service
        APIService.shared.configure(baseURL: baseUrl, apiKey: apiKey)
        
        // Verify authentication
        do {
            _ = try await APIService.shared.getHealth()
            self.apiKey = apiKey
            self.apiBaseUrl = baseUrl
            self.isAuthenticated = true
        } catch {
            throw AuthenticationError.invalidCredentials
        }
    }
    
    func logout() {
        keychain.delete("apiKey")
        keychain.delete("apiBaseUrl")
        self.apiKey = nil
        self.apiBaseUrl = nil
        self.isAuthenticated = false
        APIService.shared.clearConfiguration()
    }
    
    private func loadStoredCredentials() {
        if let apiKey = keychain.retrieve("apiKey"),
           let baseUrl = keychain.retrieve("apiBaseUrl") {
            self.apiKey = apiKey
            self.apiBaseUrl = baseUrl
            APIService.shared.configure(baseURL: baseUrl, apiKey: apiKey)
            self.isAuthenticated = true
        }
    }
}

enum AuthenticationError: LocalizedError {
    case invalidCredentials
    
    var errorDescription: String? {
        switch self {
        case .invalidCredentials:
            return "Invalid API key or unable to connect to server"
        }
    }
}


