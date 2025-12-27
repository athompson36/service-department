//
//  AsyncButton.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

/// Button that handles async operations with loading state
struct AsyncButton<Label: View>: View {
    let action: () async -> Void
    let label: () -> Label
    let style: ButtonStyle?
    
    @State private var isLoading = false
    
    init(action: @escaping () async -> Void, @ViewBuilder label: @escaping () -> Label, style: ButtonStyle? = nil) {
        self.action = action
        self.label = label
        self.style = style
    }
    
    var body: some View {
        Button(action: {
            Task {
                isLoading = true
                await action()
                isLoading = false
            }
        }) {
            if isLoading {
                ProgressView()
                    .progressViewStyle(.circular)
            } else {
                label()
            }
        }
        .disabled(isLoading)
        .buttonStyle(style ?? .borderedProminent)
    }
}

/// Convenience initializer for text-only buttons
extension AsyncButton where Label == Text {
    init(_ title: String, action: @escaping () async -> Void, style: ButtonStyle? = nil) {
        self.init(action: action, label: { Text(title) }, style: style)
    }
}

