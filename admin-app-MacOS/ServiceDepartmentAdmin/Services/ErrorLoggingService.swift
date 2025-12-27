//
//  ErrorLoggingService.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation
import OSLog

/// Service for logging errors for debugging and monitoring
class ErrorLoggingService {
    static let shared = ErrorLoggingService()
    
    private let logger = Logger(subsystem: "com.servicedepartment.admin", category: "ErrorLogging")
    
    private init() {}
    
    /// Logs an error with context information
    func log(_ error: Error, context: String? = nil, userInfo: [String: Any]? = nil) {
        let contextString = context ?? "Unknown"
        let errorDescription = error.localizedDescription
        let errorType = String(describing: type(of: error))
        
        var logMessage = "[\(contextString)] \(errorType): \(errorDescription)"
        
        if let userInfo = userInfo {
            let userInfoString = userInfo.map { "\($0.key): \($0.value)" }.joined(separator: ", ")
            logMessage += " | Context: \(userInfoString)"
        }
        
        logger.error("\(logMessage)")
        
        // Also print to console for development
        #if DEBUG
        print("❌ [ErrorLog] \(logMessage)")
        #endif
    }
    
    /// Logs an ErrorState
    func log(_ errorState: ErrorState, context: String? = nil) {
        let contextString = context ?? "Unknown"
        logger.error("[\(contextString)] \(errorState.title): \(errorState.message)")
        
        #if DEBUG
        print("❌ [ErrorLog] [\(contextString)] \(errorState.title): \(errorState.message)")
        #endif
    }
    
    /// Logs a warning
    func logWarning(_ message: String, context: String? = nil) {
        let contextString = context ?? "Unknown"
        logger.warning("[\(contextString)] \(message)")
        
        #if DEBUG
        print("⚠️ [ErrorLog] [\(contextString)] \(message)")
        #endif
    }
    
    /// Logs an info message
    func logInfo(_ message: String, context: String? = nil) {
        let contextString = context ?? "Unknown"
        logger.info("[\(contextString)] \(message)")
        
        #if DEBUG
        print("ℹ️ [ErrorLog] [\(contextString)] \(message)")
        #endif
    }
}

