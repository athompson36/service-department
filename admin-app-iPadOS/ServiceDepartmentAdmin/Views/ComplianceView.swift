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
                Text("Error: \(error)")
                    .foregroundColor(.red)
                    .padding()
            } else {
                List(complianceItems) { item in
                    NavigationLink(destination: ComplianceItemDetailView(item: item)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(item.name ?? "Compliance Item")
                                .font(.headline)
                            if let status = item.status {
                                Text(status)
                                    .font(.caption)
                                    .foregroundColor(statusColor(status))
                            }
                            if let dueDate = item.dueDate {
                                Text("Due: \(formatDate(dueDate))")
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
            }
        } catch {
            await MainActor.run {
                self.errorMessage = error.localizedDescription
                self.isLoading = false
            }
        }
    }
    
    private func statusColor(_ status: String) -> Color {
        switch status.lowercased() {
        case "compliant", "complete": return .green
        case "pending", "in progress": return .orange
        case "non-compliant", "overdue": return .red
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
                
                if let status = item.status {
                    Text("Status: \(status)")
                        .font(.body)
                }
                
                if let dueDate = item.dueDate {
                    Text("Due Date: \(dueDate)")
                        .font(.body)
                }
                
                if let description = item.description {
                    Text(description)
                        .font(.body)
                        .padding(.top)
                }
            }
            .padding()
        }
        .navigationTitle("Compliance Item")
    }
}

#Preview {
    ComplianceView()
}

