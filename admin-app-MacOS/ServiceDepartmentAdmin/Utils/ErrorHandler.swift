//
//  ErrorHandler.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

/// Centralized error handling utility that converts various error types to ErrorState
class ErrorHandler {
    
    /// Converts any Error to a user-friendly ErrorState
    static func handle(_ error: Error) -> ErrorState {
        // Handle APIError
        if let apiError = error as? APIError {
            return .server(apiError.friendlyMessage)
        }
        
        // Handle AuthenticationError
        if let authError = error as? AuthenticationError {
            return .authentication(authError.errorDescription ?? "Authentication failed")
        }
        
        // Handle URLError (network errors)
        if let urlError = error as? URLError {
            return handleURLError(urlError)
        }
        
        // Handle DecodingError
        if let decodingError = error as? DecodingError {
            return .server("Failed to parse server response. Please try again.")
        }
        
        // Handle KeychainError
        if let keychainError = error as? KeychainError {
            return .server("Secure storage error: \(keychainError.errorDescription ?? "Unknown error")")
        }
        
        // Default to unknown error
        return .unknown(error.localizedDescription)
    }
    
    /// Handles URLError and provides user-friendly messages
    private static func handleURLError(_ error: URLError) -> ErrorState {
        switch error.code {
        case .notConnectedToInternet, .networkConnectionLost:
            return .network("No internet connection. Please check your network settings and try again.")
        case .cannotConnectToHost, .cannotFindHost:
            return .network("Cannot connect to server. Please check the server address and ensure it's running.")
        case .timedOut:
            return .network("Request timed out. Please check your connection and try again.")
        case .dnsLookupFailed:
            return .network("DNS lookup failed. Please check your network connection.")
        case .badServerResponse:
            return .server("Server returned an invalid response. Please try again later.")
        case .httpTooManyRedirects:
            return .server("Too many redirects. Please check the server configuration.")
        case .resourceUnavailable:
            return .server("Resource unavailable. Please try again later.")
        case .userCancelledAuthentication:
            return .authentication("Authentication was cancelled.")
        case .userAuthenticationRequired:
            return .authentication("Authentication required. Please log in again.")
        default:
            return .network("Network error: \(error.localizedDescription)")
        }
    }
    
    /// Creates a validation error
    static func validation(_ message: String) -> ErrorState {
        return .validation(message)
    }
    
    /// Creates a server error
    static func server(_ message: String) -> ErrorState {
        return .server(message)
    }
    
    /// Creates a network error
    static func network(_ message: String) -> ErrorState {
        return .network(message)
    }
    
    /// Creates an authentication error
    static func authentication(_ message: String) -> ErrorState {
        return .authentication(message)
    }
}

