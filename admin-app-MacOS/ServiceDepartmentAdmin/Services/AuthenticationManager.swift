//
//  AuthenticationManager.swift
//  ServiceDepartmentAdmin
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
    let token: String
    let user: LoginUser
    let apiKeyId: String?
}

struct LoginUser: Codable {
    let id: String
    let email: String
    let name: String
    let role: String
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
        
        print("🔐 [Auth] Starting login process")
        print("🔐 [Auth] Base URL: \(url)")
        print("🔐 [Auth] Email: \(email)")
        
        // First, fetch CSRF token
        print("🔐 [Auth] Fetching CSRF token...")
        let csrfToken = try await fetchCSRFToken(baseURL: url)
        print("🔐 [Auth] CSRF token: \(csrfToken != nil ? "✅ Received" : "⚠️ Not received")")
        
        // Prepare login request
        let loginURL = url.replacingOccurrences(of: "/api/v1", with: "/api/v1/auth/login")
        print("🔐 [Auth] Login URL: \(loginURL)")
        guard let requestURL = URL(string: loginURL) else {
            print("❌ [Auth] Invalid login URL: \(loginURL)")
            throw AuthenticationError.invalidURL
        }
        
        var request = URLRequest(url: requestURL)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        
        // Add CSRF token to header
        if let csrfToken = csrfToken {
            request.setValue(csrfToken, forHTTPHeaderField: "x-csrf-token")
            print("🔐 [Auth] Added CSRF token to request headers")
        }
        
        let loginBody: [String: String] = [
            "email": email,
            "password": password
        ]
        
        request.httpBody = try JSONSerialization.data(withJSONObject: loginBody)
        print("🔐 [Auth] Request body size: \(request.httpBody?.count ?? 0) bytes")
        
        // Create custom URLSession for local network access
        let sessionConfig = URLSessionConfiguration.default
        sessionConfig.allowsCellularAccess = true
        sessionConfig.allowsConstrainedNetworkAccess = true
        sessionConfig.allowsExpensiveNetworkAccess = true
        sessionConfig.waitsForConnectivity = false
        sessionConfig.timeoutIntervalForRequest = 30.0
        sessionConfig.timeoutIntervalForResource = 60.0
        
        print("🔐 [Auth] URLSession Configuration:")
        print("   - allowsCellularAccess: \(sessionConfig.allowsCellularAccess)")
        print("   - allowsConstrainedNetworkAccess: \(sessionConfig.allowsConstrainedNetworkAccess)")
        print("   - allowsExpensiveNetworkAccess: \(sessionConfig.allowsExpensiveNetworkAccess)")
        print("   - waitsForConnectivity: \(sessionConfig.waitsForConnectivity)")
        print("   - timeoutIntervalForRequest: \(sessionConfig.timeoutIntervalForRequest)")
        print("   - timeoutIntervalForResource: \(sessionConfig.timeoutIntervalForResource)")
        
        let session = URLSession(configuration: sessionConfig)
        
        // Perform login request with better error handling
        do {
            print("🔐 [Auth] Sending login request to: \(request.url?.absoluteString ?? "unknown")")
            print("🔐 [Auth] Request method: \(request.httpMethod ?? "unknown")")
            print("🔐 [Auth] Request headers: \(request.allHTTPHeaderFields ?? [:])")
            
            let startTime = Date()
            let (data, response) = try await session.data(for: request)
            let duration = Date().timeIntervalSince(startTime)
            
            print("🔐 [Auth] Request completed in \(String(format: "%.2f", duration))s")
            print("🔐 [Auth] Response received")
            
            guard let httpResponse = response as? HTTPURLResponse else {
                print("❌ [Auth] Response is not HTTPURLResponse: \(type(of: response))")
                throw AuthenticationError.networkError
            }
            
            print("🔐 [Auth] HTTP Status Code: \(httpResponse.statusCode)")
            print("🔐 [Auth] Response headers: \(httpResponse.allHeaderFields)")
            print("🔐 [Auth] Response data size: \(data.count) bytes")
            
            if let responseString = String(data: data, encoding: .utf8) {
                print("🔐 [Auth] Response body: \(responseString.prefix(500))")
            }
            
            guard (200...299).contains(httpResponse.statusCode) else {
                print("❌ [Auth] HTTP error status: \(httpResponse.statusCode)")
                if let errorData = try? JSONDecoder().decode(AuthAPIErrorResponse.self, from: data) {
                    let serverMessage = errorData.error?.message ?? errorData.message ?? "Server returned an error"
                    print("❌ [Auth] Server error message: \(serverMessage)")
                    throw AuthenticationError.serverError(serverMessage)
                }
                print("❌ [Auth] Could not decode error response")
                throw AuthenticationError.invalidCredentials
            }
            
            // Decode response
            print("🔐 [Auth] Decoding login response...")
            let loginResponse = try JSONDecoder().decode(LoginResponse.self, from: data)
            print("✅ [Auth] Login successful!")
            print("   - User ID: \(loginResponse.data.user.id)")
            print("   - Email: \(loginResponse.data.user.email)")
            print("   - Name: \(loginResponse.data.user.name)")
            print("   - Role: \(loginResponse.data.user.role)")
            print("   - Token length: \(loginResponse.data.token.count) characters")
            if let apiKeyId = loginResponse.data.apiKeyId {
                print("   - API Key ID: \(apiKeyId)")
            }
            
            // Store credentials
            print("🔐 [Auth] Storing credentials in keychain...")
            try keychain.store(loginResponse.data.token, forKey: "jwtToken")
            try keychain.store(url, forKey: "apiBaseUrl")
            try keychain.store(email, forKey: "userEmail")
            print("✅ [Auth] Credentials stored")
            
            // Store user info
            let user = User(
                id: loginResponse.data.user.id,
                email: loginResponse.data.user.email,
                name: loginResponse.data.user.name,
                role: loginResponse.data.user.role
            )
            
            // Update API service
            APIService.shared.configure(baseURL: url, jwtToken: loginResponse.data.token)
            
            // Update state
            self.user = user
            self.isAuthenticated = true
            print("✅ [Auth] Authentication state updated")
        } catch let urlError as URLError {
            print("❌ [Auth] URLError occurred:")
            print("   - Code: \(urlError.code.rawValue)")
            print("   - Description: \(urlError.localizedDescription)")
            print("   - Failure URL: \(urlError.failureURLString ?? "none")")
            print("   - User Info: \(urlError.userInfo)")
            
            // Handle specific network errors
            if urlError.code == .notConnectedToInternet || urlError.code == .networkConnectionLost {
                print("❌ [Auth] Network connection issue: notConnectedToInternet or networkConnectionLost")
                throw AuthenticationError.networkError
            } else if urlError.code == .cannotConnectToHost || urlError.code == .timedOut || urlError.code == .cannotFindHost || urlError.code == .dnsLookupFailed {
                print("❌ [Auth] Connection failed: cannotConnectToHost, timedOut, cannotFindHost, or dnsLookupFailed")
                
                // Inspect underlying NSError for local network restrictions info when available
                let nsError = urlError as NSError
                let underlying = nsError.userInfo[NSUnderlyingErrorKey] as? NSError
                let nwPath = nsError.userInfo["_NSURLErrorNWPathKey"] as? String
                let underlyingDomain = underlying?.domain
                let underlyingNWPath = underlying?.userInfo["_NSURLErrorNWPathKey"] as? String
                
                print("   - NSError domain: \(nsError.domain)")
                print("   - NSError code: \(nsError.code)")
                print("   - NWPath: \(nwPath ?? "none")")
                print("   - Underlying domain: \(underlyingDomain ?? "none")")
                print("   - Underlying NWPath: \(underlyingNWPath ?? "none")")
                print("   - All userInfo keys: \(nsError.userInfo.keys.joined(separator: ", "))")

                if (underlyingDomain == "kCFErrorDomainCFNetwork" || nsError.domain == "kCFErrorDomainCFNetwork") &&
                    (nwPath == "unsatisfied (Local network prohibited)" || underlyingNWPath == "unsatisfied (Local network prohibited)") {
                    print("❌ [Auth] Local network is blocked by system")
                    throw AuthenticationError.localNetworkBlocked
                }
                print("❌ [Auth] Generic network error")
                throw AuthenticationError.networkError
            } else {
                print("❌ [Auth] Other URLError: \(urlError)")
                throw AuthenticationError.networkError
            }
        } catch {
            print("❌ [Auth] Unexpected error type: \(type(of: error))")
            print("❌ [Auth] Error: \(error.localizedDescription)")
            print("❌ [Auth] Full error: \(error)")
            
            // Re-throw authentication errors
            if error is AuthenticationError {
                throw error
            }
            // Convert other errors to network error
            print("❌ [Auth] Converting to network error")
            throw AuthenticationError.networkError
        }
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
            if keychain.retrieve("userEmail") != nil {
                // We don't have full user info, but we can mark as authenticated
                // The app will fetch user info on first API call if needed
                self.isAuthenticated = true
            }
        }
    }
    
    /// Fetch CSRF token from backend
    private func fetchCSRFToken(baseURL: String) async throws -> String? {
        // Try /api/csrf-token endpoint
        let csrfURL = baseURL.replacingOccurrences(of: "/api/v1", with: "/api/csrf-token")
        print("🔐 [Auth] Fetching CSRF token from: \(csrfURL)")
        guard let url = URL(string: csrfURL) else {
            print("⚠️ [Auth] Invalid CSRF token URL: \(csrfURL)")
            return nil // If URL is invalid, continue without CSRF token
        }
        
        var request = URLRequest(url: url)
        request.httpMethod = "GET"
        request.timeoutInterval = 5.0
        
        // Create custom URLSession for local network access
        let sessionConfig = URLSessionConfiguration.default
        sessionConfig.allowsCellularAccess = true
        sessionConfig.allowsConstrainedNetworkAccess = true
        sessionConfig.allowsExpensiveNetworkAccess = true
        sessionConfig.waitsForConnectivity = false
        sessionConfig.timeoutIntervalForRequest = 10.0
        let session = URLSession(configuration: sessionConfig)
        
        do {
            print("🔐 [Auth] Sending CSRF token request...")
            let startTime = Date()
            let (data, response) = try await session.data(for: request)
            let duration = Date().timeIntervalSince(startTime)
            print("🔐 [Auth] CSRF token request completed in \(String(format: "%.2f", duration))s")
            
            guard let httpResponse = response as? HTTPURLResponse,
                  (200...299).contains(httpResponse.statusCode) else {
                return nil // If CSRF endpoint fails, continue without token
            }
            
            // Try to decode CSRF token response
            if let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               let dataDict = json["data"] as? [String: Any],
               let token = dataDict["token"] as? String {
                return token
            }
            
            // Alternative response format
            if let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               let token = json["token"] as? String {
                return token
            }
            
            return nil
        } catch {
            // If CSRF token fetch fails, continue without it
            // The backend might skip CSRF for certain requests
            return nil
        }
    }
}

struct AuthAPIErrorResponse: Codable {
    let error: AuthAPIErrorDetail?
    let message: String?
}

struct AuthAPIErrorDetail: Codable {
    let code: String?
    let message: String?
}

enum AuthenticationError: LocalizedError {
    case invalidCredentials
    case invalidURL
    case networkError
    case serverError(String)
    case localNetworkBlocked
    
    var errorDescription: String? {
        switch self {
        case .invalidCredentials:
            return "Invalid email or password"
        case .invalidURL:
            return "Invalid server URL"
        case .networkError:
            return "Network error. Please check your connection and try again."
        case .serverError(let message):
            return message
        case .localNetworkBlocked:
            return "Local network access is blocked. Please grant local network permission in System Settings > Privacy & Security > Local Network, or check your network connection."
        }
    }
    
    var recoverySuggestion: String? {
        switch self {
        case .localNetworkBlocked:
            return "1. Open System Settings\n2. Go to Privacy & Security > Local Network\n3. Enable access for Service Department Admin\n4. Try logging in again"
        default:
            return nil
        }
    }
}

