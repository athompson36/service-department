//
//  ComplianceView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct ComplianceView: View {
    @State private var complianceItems: [ComplianceItem] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    
    var body: some View {
        VStack {
            if isLoading {
                ProgressView("Loading compliance items...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                VStack {
                    Text("Error: \(error)")
                        .foregroundColor(.red)
                    Button("Retry") {
                        Task {
                            await loadComplianceItems()
                        }
                    }
                    .buttonStyle(.bordered)
                }
                .padding()
            } else if complianceItems.isEmpty {
                VStack(spacing: 16) {
                    Image(systemName: "checkmark.shield")
                        .font(.system(size: 48))
                        .foregroundColor(.secondary)
                    Text("No Compliance Items")
                        .font(.headline)
                        .foregroundColor(.secondary)
                    Text("Compliance items will appear here when added to the system.")
                        .font(.caption)
                        .foregroundColor(.secondary)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .padding()
            } else {
                List(complianceItems) { item in
                    NavigationLink(destination: ComplianceItemDetailView(item: item)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(item.name ?? "Compliance Item")
                                .font(.headline)
                            if let identifier = item.identifier {
                                Text(identifier)
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                            if let status = item.status {
                                Text(status)
                                    .font(.caption)
                                    .foregroundColor(statusColor(status))
                            }
                            if let dueDate = item.dueDate {
                                Text("Expires: \(formatDate(dueDate))")
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Compliance")
        .refreshable {
            await loadComplianceItems()
        }
        .task {
            await loadComplianceItems()
        }
    }
    
    private func loadComplianceItems() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let itemsResult = try await APIService.shared.getComplianceItems()
            await MainActor.run {
                self.complianceItems = itemsResult
                self.isLoading = false
                print("✅ [Compliance] Loaded \(itemsResult.count) compliance items")
                if itemsResult.isEmpty {
                    print("⚠️ [Compliance] No compliance items found in database")
                }
            }
        } catch {
            await MainActor.run {
                print("❌ [Compliance] Error loading compliance items: \(error.localizedDescription)")
                if let urlError = error as? URLError {
                    print("   - URLError code: \(urlError.code.rawValue)")
                    print("   - URLError description: \(urlError.localizedDescription)")
                }
                self.errorMessage = error.localizedDescription
                self.isLoading = false
            }
        }
    }
    
    private func statusColor(_ status: String) -> Color {
        switch status.lowercased() {
        case "compliant", "complete": return .green
        case "warning", "expiring soon": return .orange
        case "non-compliant", "overdue": return .red
        case "pending", "in progress": return .orange
        default: return .gray
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

struct ComplianceItemDetailView: View {
    let item: ComplianceItem
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(item.name ?? "Compliance Item")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let type = item.type {
                    Text("Type: \(type)")
                        .font(.headline)
                        .foregroundColor(.secondary)
                }
                
                if let identifier = item.identifier {
                    Text("Identifier: \(identifier)")
                        .font(.body)
                }
                
                if let status = item.status {
                    HStack {
                        Text("Status:")
                            .font(.body)
                        Text(status)
                            .font(.body)
                            .foregroundColor(statusColor(status))
                            .fontWeight(.semibold)
                    }
                }
                
                if let dueDate = item.dueDate {
                    Text("Expires: \(formatDate(dueDate))")
                        .font(.body)
                }
                
                if let description = item.description {
                    Text("Notes:")
                        .font(.headline)
                        .padding(.top)
                    Text(description)
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Compliance Item")
    }
    
    private func statusColor(_ status: String) -> Color {
        switch status.lowercased() {
        case "compliant", "complete": return .green
        case "warning", "expiring soon": return .orange
        case "non-compliant", "overdue": return .red
        case "pending", "in progress": return .orange
        default: return .gray
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

#Preview {
    ComplianceView()
}

