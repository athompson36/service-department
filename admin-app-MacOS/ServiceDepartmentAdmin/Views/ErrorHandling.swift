//
//  ErrorHandling.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

/// Represents an error state with user-friendly information
struct ErrorState: Identifiable {
    let id = UUID()
    let title: String
    let message: String
    let error: Error?
    
    init(title: String, message: String, error: Error? = nil) {
        self.title = title
        self.message = message
        self.error = error
    }
}

/// Handles errors and converts them to user-friendly error states
struct ErrorHandler {
    static func handle(_ error: Error) -> ErrorState {
        if let apiError = error as? APIError {
            switch apiError {
            case .networkError(let underlying):
                return ErrorState(
                    title: "Network Error",
                    message: "Unable to connect to the server. Please check your internet connection.",
                    error: underlying
                )
            case .invalidResponse:
                return ErrorState(
                    title: "Invalid Response",
                    message: "The server returned an invalid response. Please try again.",
                    error: error
                )
            case .httpError(let code):
                if code == 401 {
                    return ErrorState(
                        title: "Unauthorized",
                        message: "Your session has expired. Please log in again.",
                        error: error
                    )
                } else if code == 404 {
                    return ErrorState(
                        title: "Not Found",
                        message: "The requested resource was not found.",
                        error: error
                    )
                } else {
                    return ErrorState(
                        title: "Server Error",
                        message: "The server returned an error (HTTP \(code)).",
                        error: error
                    )
                }
            case .serverError(let message):
                return ErrorState(
                    title: "Server Error",
                    message: message,
                    error: error
                )
            case .decodingError(let underlying):
                return ErrorState(
                    title: "Data Error",
                    message: "Unable to process the server response.",
                    error: underlying
                )
            case .notConfigured:
                return ErrorState(
                    title: "Configuration Error",
                    message: "The API service is not properly configured.",
                    error: error
                )
            case .invalidURL:
                return ErrorState(
                    title: "Invalid URL",
                    message: "The requested URL is invalid.",
                    error: error
                )
            case .unknown:
                return ErrorState(
                    title: "Unknown Error",
                    message: "An unknown error occurred. Please try again.",
                    error: error
                )
            }
        }
        
        return ErrorState(
            title: "Error",
            message: error.localizedDescription,
            error: error
        )
    }
}

/// Error logging service for tracking errors throughout the app
class ErrorLoggingService {
    static let shared = ErrorLoggingService()
    
    private init() {}
    
    func log(_ error: Error, context: String) {
        #if DEBUG
        print("❌ [\(context)] Error: \(error.localizedDescription)")
        // ErrorState is a struct, not a protocol, so we can't cast Error to ErrorState
        // Instead, use ErrorHandler to convert it
        let errorState = ErrorHandler.handle(error)
        print("   Title: \(errorState.title)")
        print("   Message: \(errorState.message)")
        #endif
        
        // In production, you might send this to a logging service
        // like Firebase Crashlytics, Sentry, etc.
    }
    
    func logInfo(_ message: String, context: String) {
        #if DEBUG
        print("ℹ️ [\(context)] \(message)")
        #endif
        
        // In production, you might send this to an analytics service
    }
    
    func logWarning(_ message: String, context: String) {
        #if DEBUG
        print("⚠️ [\(context)] \(message)")
        #endif
    }
}

