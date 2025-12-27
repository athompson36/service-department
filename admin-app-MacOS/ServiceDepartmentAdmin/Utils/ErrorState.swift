//
//  ErrorState.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

/// Represents different types of errors that can occur in the application
enum ErrorState: Identifiable, Equatable {
    case network(String)
    case validation(String)
    case server(String)
    case authentication(String)
    case unknown(String)
    
    var id: String {
        switch self {
        case .network(let msg): return "network-\(msg)"
        case .validation(let msg): return "validation-\(msg)"
        case .server(let msg): return "server-\(msg)"
        case .authentication(let msg): return "auth-\(msg)"
        case .unknown(let msg): return "unknown-\(msg)"
        }
    }
    
    var message: String {
        switch self {
        case .network(let msg): return msg
        case .validation(let msg): return msg
        case .server(let msg): return msg
        case .authentication(let msg): return msg
        case .unknown(let msg): return msg
        }
    }
    
    var title: String {
        switch self {
        case .network: return "Network Error"
        case .validation: return "Validation Error"
        case .server: return "Server Error"
        case .authentication: return "Authentication Error"
        case .unknown: return "Error"
        }
    }
    
    var canRetry: Bool {
        switch self {
        case .network, .server:
            return true
        case .validation, .authentication, .unknown:
            return false
        }
    }
    
    static func == (lhs: ErrorState, rhs: ErrorState) -> Bool {
        lhs.id == rhs.id
    }
}

