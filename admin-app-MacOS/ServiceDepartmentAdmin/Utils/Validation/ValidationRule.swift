//
//  ValidationRule.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

/// Result of a validation check
enum ValidationResult {
    case valid
    case invalid(String)
}

/// Protocol for validation rules
protocol ValidationRule {
    /// Validates a value and returns a result
    func validate(_ value: String) -> ValidationResult
}

/// Combines multiple validation rules
struct CombinedValidationRule: ValidationRule {
    let rules: [ValidationRule]
    
    func validate(_ value: String) -> ValidationResult {
        for rule in rules {
            if case .invalid(let message) = rule.validate(value) {
                return .invalid(message)
            }
        }
        return .valid
    }
}

