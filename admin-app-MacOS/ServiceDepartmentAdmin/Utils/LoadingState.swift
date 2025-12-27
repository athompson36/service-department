//
//  LoadingState.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

/// Represents different loading states
enum LoadingState: Equatable {
    case idle
    case loading
    case success
    case failed(ErrorState)
    
    var isLoading: Bool {
        if case .loading = self {
            return true
        }
        return false
    }
    
    var isSuccess: Bool {
        if case .success = self {
            return true
        }
        return false
    }
    
    var error: ErrorState? {
        if case .failed(let error) = self {
            return error
        }
        return nil
    }
}

