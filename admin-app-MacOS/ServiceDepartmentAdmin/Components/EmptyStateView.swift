//
//  EmptyStateView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

/// Displays an empty state with icon, message, and optional action
struct EmptyStateView: View {
    let icon: String
    let title: String
    let message: String
    let actionTitle: String?
    let action: (() -> Void)?
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    init(
        icon: String,
        title: String,
        message: String,
        actionTitle: String? = nil,
        action: (() -> Void)? = nil
    ) {
        self.icon = icon
        self.title = title
        self.message = message
        self.actionTitle = actionTitle
        self.action = action
    }
    
    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: icon)
                .font(.system(size: 64))
                .foregroundColor(.secondary)
                .symbolRenderingMode(.hierarchical)
            
            VStack(spacing: 8) {
                Text(title)
                    .font(.title2)
                    .fontWeight(.semibold)
                    .foregroundColor(theme.textPrimary(for: scheme))
                
                Text(message)
                    .font(.body)
                    .foregroundColor(theme.textSecondary(for: scheme))
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 40)
            }
            
            if let actionTitle = actionTitle, let action = action {
                Button(action: action) {
                    Label(actionTitle, systemImage: "plus.circle.fill")
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(40)
    }
}

/// Predefined empty state configurations
extension EmptyStateView {
    static func noJobs(action: @escaping () -> Void) -> EmptyStateView {
        EmptyStateView(
            icon: "wrench.and.screwdriver",
            title: "No Jobs",
            message: "Get started by creating your first job",
            actionTitle: "Create Job",
            action: action
        )
    }
    
    static func noCustomers(action: @escaping () -> Void) -> EmptyStateView {
        EmptyStateView(
            icon: "person.2",
            title: "No Customers",
            message: "Add your first customer to get started",
            actionTitle: "Add Customer",
            action: action
        )
    }
    
    static func noEmployees(action: @escaping () -> Void) -> EmptyStateView {
        EmptyStateView(
            icon: "person.3",
            title: "No Employees",
            message: "Add your first employee to get started",
            actionTitle: "Add Employee",
            action: action
        )
    }
    
    static func noInvoices(action: @escaping () -> Void) -> EmptyStateView {
        EmptyStateView(
            icon: "doc.text",
            title: "No Invoices",
            message: "Create your first invoice to get started",
            actionTitle: "Create Invoice",
            action: action
        )
    }
    
    static func noItems(title: String, message: String, actionTitle: String, action: @escaping () -> Void) -> EmptyStateView {
        EmptyStateView(
            icon: "folder",
            title: title,
            message: message,
            actionTitle: actionTitle,
            action: action
        )
    }
    
    static func noItems(title: String, message: String) -> EmptyStateView {
        EmptyStateView(
            icon: "folder",
            title: title,
            message: message,
            actionTitle: nil,
            action: nil
        )
    }
}

