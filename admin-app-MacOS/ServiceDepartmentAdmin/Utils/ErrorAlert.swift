//
//  ErrorAlert.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

/// View modifier that displays error alerts consistently across the app
struct ErrorAlert: ViewModifier {
    @Binding var error: ErrorState?
    var onRetry: (() -> Void)?
    
    func body(content: Content) -> some View {
        content
            .alert(error?.title ?? "Error", isPresented: .constant(error != nil)) {
                Button("OK") {
                    error = nil
                }
                if let error = error, error.canRetry, let onRetry = onRetry {
                    Button("Retry") {
                        error = nil
                        onRetry()
                    }
                }
            } message: {
                if let error = error {
                    Text(error.message)
                }
            }
    }
}

extension View {
    /// Adds error alert functionality to a view
    /// - Parameters:
    ///   - error: Binding to the error state
    ///   - onRetry: Optional retry closure that will be called when user taps Retry
    func errorAlert(error: Binding<ErrorState?>, onRetry: (() -> Void)? = nil) -> some View {
        modifier(ErrorAlert(error: error, onRetry: onRetry))
    }
}

/// View that displays an error with a retry button
struct ErrorView: View {
    let error: ErrorState
    let onRetry: (() -> Void)?
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: errorIcon)
                .font(.system(size: 48))
                .foregroundColor(errorColor)
            
            Text(error.title)
                .font(.headline)
            
            Text(error.message)
                .font(.body)
                .foregroundColor(.secondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal)
            
            if error.canRetry, let onRetry = onRetry {
                Button("Retry") {
                    onRetry()
                }
                .buttonStyle(.borderedProminent)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding()
        .background(theme.surface(for: scheme))
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .shadow(color: .black.opacity(0.06), radius: 8, y: 4)
    }
    
    private var errorIcon: String {
        switch error {
        case .network: return "wifi.slash"
        case .validation: return "exclamationmark.triangle"
        case .server: return "server.rack"
        case .authentication: return "lock.shield"
        case .unknown: return "exclamationmark.circle"
        }
    }
    
    private var errorColor: Color {
        switch error {
        case .network: return .orange
        case .validation: return .yellow
        case .server: return .red
        case .authentication: return .purple
        case .unknown: return .gray
        }
    }
}

