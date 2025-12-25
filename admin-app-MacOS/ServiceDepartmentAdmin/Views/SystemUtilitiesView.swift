//
//  SystemUtilitiesView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct SystemUtilitiesView: View {
    @State private var showResetConfirmation = false
    @State private var isProcessing = false
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            Form {
                Section("Database") {
                    Button("Reset Health Metrics") { showResetConfirmation = true }
                        .foregroundColor(.orange)
                }
                Section("System") {
                    Button("Clear Cache") { Task { await clearCache() } }
                        .foregroundColor(.blue)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
        }
        .navigationTitle("System Utilities")
        .alert("Reset Health Metrics", isPresented: $showResetConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Reset", role: .destructive) { Task { await resetHealthMetrics() } }
        } message: {
            Text("This will reset all health metrics. This action cannot be undone.")
        }
    }
    
    private func resetHealthMetrics() async {
        isProcessing = true
        do {
            try await APIService.shared.resetHealthMetrics()
            // Show success message
        } catch {
            // Show error message
        }
        isProcessing = false
    }
    
    private func clearCache() async {
        isProcessing = true
        // Clear cache logic
        isProcessing = false
    }
}

#Preview {
    SystemUtilitiesView()
}

