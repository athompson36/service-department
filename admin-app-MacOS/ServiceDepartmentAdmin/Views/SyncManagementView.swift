//
//  SyncManagementView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct SyncManagementView: View {
    @State private var syncStatus: SyncStatus? = nil
    @State private var isLoading = false
    @State private var errorMessage: String?
    
    var body: some View {
        VStack {
            if isLoading {
                ProgressView("Loading sync status...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                Text("Error: \(error)")
                    .foregroundColor(.red)
                    .padding()
            } else if let status = syncStatus {
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        Text("Sync Status")
                            .font(.title)
                            .fontWeight(.bold)
                            .padding()
                        
                        if let lastSync = status.lastSync {
                            Text("Last Sync: \(formatDate(lastSync))")
                                .font(.body)
                                .padding()
                        }
                        
                        if let statusText = status.status {
                            Text("Status: \(statusText)")
                                .font(.body)
                                .padding()
                        }
                        
                        Button("Sync Now") {
                            Task {
                                await performSync()
                            }
                        }
                        .buttonStyle(.borderedProminent)
                        .padding()
                    }
                }
            }
        }
        .navigationTitle("Sync Management")
        .task {
            await loadSyncStatus()
        }
    }
    
    private func loadSyncStatus() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let status = try await APIService.shared.getSyncStatus()
            await MainActor.run {
                self.syncStatus = status
                self.isLoading = false
            }
        } catch {
            await MainActor.run {
                self.errorMessage = error.localizedDescription
                self.isLoading = false
            }
        }
    }
    
    private func performSync() async {
        isLoading = true
        do {
            try await APIService.shared.performSync()
            await loadSyncStatus()
        } catch {
            await MainActor.run {
                self.errorMessage = error.localizedDescription
                self.isLoading = false
            }
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            displayFormatter.timeStyle = .short
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

#Preview {
    SyncManagementView()
}

