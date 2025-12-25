//
//  BookkeepingView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct BookkeepingView: View {
    @State private var entries: [BookkeepingEntry] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var startDate = Calendar.current.date(byAdding: .month, value: -1, to: Date()) ?? Date()
    @State private var endDate = Date()
    @State private var showCreateModal = false
    
    var body: some View {
        VStack {
            HStack {
                DatePicker("Start", selection: $startDate, displayedComponents: .date)
                DatePicker("End", selection: $endDate, displayedComponents: .date)
                Button("Load") {
                    Task {
                        await loadEntries()
                    }
                }
                Spacer()
                Button(action: { showCreateModal = true }) {
                    Image(systemName: "plus")
                }
            }
            .padding()
            
            if isLoading {
                ProgressView("Loading entries...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                Text("Error: \(error)")
                    .foregroundColor(.red)
                    .padding()
            } else {
                List(entries) { entry in
                    NavigationLink(destination: BookkeepingEntryDetailView(entry: entry)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(entry.description ?? "Entry")
                                .font(.headline)
                            if let amount = entry.amount {
                                Text("$\(String(format: "%.2f", amount))")
                                    .font(.subheadline)
                                    .fontWeight(.semibold)
                            }
                            if let date = entry.date {
                                Text(formatDate(date))
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Bookkeeping")
        .task {
            await loadEntries()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateBookkeepingEntryView(onEntryCreated: {
                Task {
                    await loadEntries()
                }
            })
        }
    }
    
    private func loadEntries() async {
        isLoading = true
        errorMessage = nil
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            let entriesResult = try await APIService.shared.getBookkeepingEntries(
                startDate: formatter.string(from: startDate),
                endDate: formatter.string(from: endDate)
            )
            await MainActor.run {
                self.entries = entriesResult
                self.isLoading = false
            }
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
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

struct BookkeepingEntryDetailView: View {
    let entry: BookkeepingEntry
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(entry.description ?? "Entry Details")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let amount = entry.amount {
                    Text("Amount: $\(String(format: "%.2f", amount))")
                        .font(.headline)
                }
                
                if let category = entry.category {
                    Text("Category: \(category)")
                        .font(.body)
                }
                
                if let date = entry.date {
                    Text("Date: \(date)")
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Entry Details")
    }
}

struct CreateBookkeepingEntryView: View {
    let onEntryCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var description: String = ""
    @State private var amount: String = ""
    @State private var category: String = ""
    @State private var isSaving = false
    
    var body: some View {
        NavigationView {
            Form {
                TextField("Description", text: $description)
                TextField("Amount", text: $amount)
                TextField("Category", text: $category)
            }
            .navigationTitle("Create Entry")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            await saveEntry()
                        }
                    }
                    .disabled(isSaving || description.isEmpty)
                }
            }
        }
    }
    
    private func saveEntry() async {
        isSaving = true
        do {
            var data: [String: Any?] = ["description": description]
            if let amountValue = Double(amount) { data["amount"] = amountValue }
            if !category.isEmpty { data["category"] = category }
            
            _ = try await APIService.shared.createBookkeepingEntry(data: data)
            await MainActor.run {
                dismiss()
                onEntryCreated()
            }
        } catch {
            isSaving = false
        }
    }
}

#Preview {
    BookkeepingView()
}

