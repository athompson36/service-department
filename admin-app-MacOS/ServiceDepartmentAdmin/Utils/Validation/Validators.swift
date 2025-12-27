//
//  Validators.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

/// Validates that a field is not empty
struct RequiredValidator: ValidationRule {
    let message: String
    
    init(message: String = "This field is required") {
        self.message = message
    }
    
    func validate(_ value: String) -> ValidationResult {
        return value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? .invalid(message)
            : .valid
    }
}

/// Validates email format
struct EmailValidator: ValidationRule {
    let message: String
    
    init(message: String = "Please enter a valid email address") {
        self.message = message
    }
    
    func validate(_ value: String) -> ValidationResult {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        
        // Empty is valid (use RequiredValidator for required fields)
        if trimmed.isEmpty {
            return .valid
        }
        
        // Email regex pattern
        let emailRegex = #"^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$"#
        let predicate = NSPredicate(format: "SELF MATCHES[c] %@", emailRegex)
        
        return predicate.evaluate(with: trimmed)
            ? .valid
            : .invalid(message)
    }
}

/// Validates phone number format (US format)
struct PhoneValidator: ValidationRule {
    let message: String
    let allowEmpty: Bool
    
    init(message: String = "Please enter a valid phone number", allowEmpty: Bool = true) {
        self.message = message
        self.allowEmpty = allowEmpty
    }
    
    func validate(_ value: String) -> ValidationResult {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        
        if trimmed.isEmpty {
            return allowEmpty ? .valid : .invalid(message)
        }
        
        // Remove common phone number formatting
        let cleaned = trimmed
            .replacingOccurrences(of: "(", with: "")
            .replacingOccurrences(of: ")", with: "")
            .replacingOccurrences(of: "-", with: "")
            .replacingOccurrences(of: " ", with: "")
            .replacingOccurrences(of: ".", with: "")
        
        // Check if it's all digits and has 10 or 11 digits
        let digitsOnly = cleaned.allSatisfy { $0.isNumber }
        let validLength = cleaned.count == 10 || cleaned.count == 11
        
        return digitsOnly && validLength
            ? .valid
            : .invalid(message)
    }
}

/// Validates that a value is a valid number
struct NumberValidator: ValidationRule {
    let message: String
    let min: Double?
    let max: Double?
    let allowEmpty: Bool
    
    init(message: String = "Please enter a valid number", min: Double? = nil, max: Double? = nil, allowEmpty: Bool = true) {
        self.message = message
        self.min = min
        self.max = max
        self.allowEmpty = allowEmpty
    }
    
    func validate(_ value: String) -> ValidationResult {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        
        if trimmed.isEmpty {
            return allowEmpty ? .valid : .invalid(message)
        }
        
        guard let number = Double(trimmed) else {
            return .invalid(message)
        }
        
        if let min = min, number < min {
            return .invalid("Value must be at least \(min)")
        }
        
        if let max = max, number > max {
            return .invalid("Value must be at most \(max)")
        }
        
        return .valid
    }
}

/// Validates that a value is a valid integer
struct IntegerValidator: ValidationRule {
    let message: String
    let min: Int?
    let max: Int?
    let allowEmpty: Bool
    
    init(message: String = "Please enter a valid whole number", min: Int? = nil, max: Int? = nil, allowEmpty: Bool = true) {
        self.message = message
        self.min = min
        self.max = max
        self.allowEmpty = allowEmpty
    }
    
    func validate(_ value: String) -> ValidationResult {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        
        if trimmed.isEmpty {
            return allowEmpty ? .valid : .invalid(message)
        }
        
        guard let number = Int(trimmed) else {
            return .invalid(message)
        }
        
        if let min = min, number < min {
            return .invalid("Value must be at least \(min)")
        }
        
        if let max = max, number > max {
            return .invalid("Value must be at most \(max)")
        }
        
        return .valid
    }
}

/// Validates URL format
struct URLValidator: ValidationRule {
    let message: String
    let allowEmpty: Bool
    
    init(message: String = "Please enter a valid URL", allowEmpty: Bool = true) {
        self.message = message
        self.allowEmpty = allowEmpty
    }
    
    func validate(_ value: String) -> ValidationResult {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        
        if trimmed.isEmpty {
            return allowEmpty ? .valid : .invalid(message)
        }
        
        // Try to create a URL
        if URL(string: trimmed) != nil {
            return .valid
        }
        
        // Try with http:// prefix
        if URL(string: "http://\(trimmed)") != nil {
            return .valid
        }
        
        return .invalid(message)
    }
}

/// Validates minimum length
struct MinLengthValidator: ValidationRule {
    let minLength: Int
    let message: String
    
    init(minLength: Int, message: String? = nil) {
        self.minLength = minLength
        self.message = message ?? "Must be at least \(minLength) characters"
    }
    
    func validate(_ value: String) -> ValidationResult {
        return value.count >= minLength
            ? .valid
            : .invalid(message)
    }
}

/// Validates maximum length
struct MaxLengthValidator: ValidationRule {
    let maxLength: Int
    let message: String
    
    init(maxLength: Int, message: String? = nil) {
        self.maxLength = maxLength
        self.message = message ?? "Must be at most \(maxLength) characters"
    }
    
    func validate(_ value: String) -> ValidationResult {
        return value.count <= maxLength
            ? .valid
            : .invalid(message)
    }
}

/// Validates that a value matches a pattern
struct PatternValidator: ValidationRule {
    let pattern: String
    let message: String
    let allowEmpty: Bool
    
    init(pattern: String, message: String, allowEmpty: Bool = true) {
        self.pattern = pattern
        self.message = message
        self.allowEmpty = allowEmpty
    }
    
    func validate(_ value: String) -> ValidationResult {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        
        if trimmed.isEmpty {
            return allowEmpty ? .valid : .invalid(message)
        }
        
        let predicate = NSPredicate(format: "SELF MATCHES %@", pattern)
        return predicate.evaluate(with: trimmed)
            ? .valid
            : .invalid(message)
    }
}

