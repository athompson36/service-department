//
//  FormValidator.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

/// Validates an entire form with multiple fields
class FormValidator {
    private var fieldValidators: [String: [ValidationRule]] = [:]
    private var fieldValues: [String: String] = [:]
    
    /// Adds a validation rule for a field
    func addRule(for field: String, rule: ValidationRule) {
        if fieldValidators[field] == nil {
            fieldValidators[field] = []
        }
        fieldValidators[field]?.append(rule)
    }
    
    /// Adds multiple validation rules for a field
    func addRules(for field: String, rules: [ValidationRule]) {
        if fieldValidators[field] == nil {
            fieldValidators[field] = []
        }
        fieldValidators[field]?.append(contentsOf: rules)
    }
    
    /// Sets the value for a field
    func setValue(_ value: String, for field: String) {
        fieldValues[field] = value
    }
    
    /// Validates a specific field
    func validateField(_ field: String) -> ValidationResult {
        guard let rules = fieldValidators[field] else {
            return .valid
        }
        
        let value = fieldValues[field] ?? ""
        
        for rule in rules {
            if case .invalid(let message) = rule.validate(value) {
                return .invalid(message)
            }
        }
        
        return .valid
    }
    
    /// Validates all fields
    func validateAll() -> [String: String] {
        var errors: [String: String] = [:]
        
        for field in fieldValidators.keys {
            if case .invalid(let message) = validateField(field) {
                errors[field] = message
            }
        }
        
        return errors
    }
    
    /// Checks if the form is valid
    func isValid() -> Bool {
        return validateAll().isEmpty
    }
    
    /// Clears all validators and values
    func reset() {
        fieldValidators.removeAll()
        fieldValues.removeAll()
    }
}

