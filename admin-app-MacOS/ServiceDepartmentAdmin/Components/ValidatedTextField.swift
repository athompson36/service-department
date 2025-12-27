//
//  ValidatedTextField.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

/// TextField with built-in validation and error display
struct ValidatedTextField: View {
    let title: String
    @Binding var text: String
    let rules: [ValidationRule]
    let placeholder: String?
    
    @State private var errorMessage: String?
    @State private var hasBeenTouched = false
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    init(_ title: String, text: Binding<String>, rules: [ValidationRule] = [], placeholder: String? = nil) {
        self.title = title
        self._text = text
        self.rules = rules
        self.placeholder = placeholder
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.headline)
                .foregroundColor(theme.textPrimary(for: scheme))
            
            TextField(placeholder ?? title, text: $text)
                .textFieldStyle(.roundedBorder)
                .onChange(of: text) { _, newValue in
                    if hasBeenTouched {
                        validate(newValue)
                    }
                }
                .onChange(of: text) { _, _ in
                    // Mark as touched when user starts typing
                    if !hasBeenTouched {
                        hasBeenTouched = true
                    }
                }
            
            if let error = errorMessage {
                HStack(spacing: 4) {
                    Image(systemName: "exclamationmark.circle.fill")
                        .font(.caption)
                        .foregroundColor(.red)
                    Text(error)
                        .font(.caption)
                        .foregroundColor(.red)
                }
            }
        }
    }
    
    private func validate(_ value: String) {
        for rule in rules {
            if case .invalid(let message) = rule.validate(value) {
                errorMessage = message
                return
            }
        }
        errorMessage = nil
    }
    
    /// Validates the field and returns true if valid
    func validate() -> Bool {
        hasBeenTouched = true
        for rule in rules {
            if case .invalid(let message) = rule.validate(text) {
                errorMessage = message
                return false
            }
        }
        errorMessage = nil
        return true
    }
}

/// SecureField with built-in validation
struct ValidatedSecureField: View {
    let title: String
    @Binding var text: String
    let rules: [ValidationRule]
    let placeholder: String?
    
    @State private var errorMessage: String?
    @State private var hasBeenTouched = false
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    init(_ title: String, text: Binding<String>, rules: [ValidationRule] = [], placeholder: String? = nil) {
        self.title = title
        self._text = text
        self.rules = rules
        self.placeholder = placeholder
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.headline)
                .foregroundColor(theme.textPrimary(for: scheme))
            
            SecureField(placeholder ?? title, text: $text)
                .textFieldStyle(.roundedBorder)
                .onChange(of: text) { _, newValue in
                    if hasBeenTouched {
                        validate(newValue)
                    }
                }
                .onChange(of: text) { _, _ in
                    if !hasBeenTouched {
                        hasBeenTouched = true
                    }
                }
            
            if let error = errorMessage {
                HStack(spacing: 4) {
                    Image(systemName: "exclamationmark.circle.fill")
                        .font(.caption)
                        .foregroundColor(.red)
                    Text(error)
                        .font(.caption)
                        .foregroundColor(.red)
                }
            }
        }
    }
    
    private func validate(_ value: String) {
        for rule in rules {
            if case .invalid(let message) = rule.validate(value) {
                errorMessage = message
                return
            }
        }
        errorMessage = nil
    }
    
    func validate() -> Bool {
        hasBeenTouched = true
        for rule in rules {
            if case .invalid(let message) = rule.validate(text) {
                errorMessage = message
                return false
            }
        }
        errorMessage = nil
        return true
    }
}

