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
    @State private var error: ErrorState?
    @State private var startDate = Calendar.current.date(byAdding: .month, value: -1, to: Date()) ?? Date()
    @State private var endDate = Date()
    @State private var showCreateModal = false
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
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
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadEntries()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if entries.isEmpty {
                    EmptyStateView(
                        icon: "book",
                        title: "No Entries",
                        message: "No bookkeeping entries found for the selected date range",
                        actionTitle: "Create Entry",
                        action: { showCreateModal = true }
                    )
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
        error = nil
        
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
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "BookkeepingView")
            await MainActor.run {
                self.error = errorState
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
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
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
                    }
                    
                    if let date = entry.date {
                        Text("Date: \(date)")
                    }
                }
                .padding()
                .background(theme.surface(for: scheme))
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                .shadow(color: .black.opacity(0.06), radius: 8, y: 4)
            }
            .scrollIndicators(.hidden)
            .padding()
        }
    }
}

struct CreateBookkeepingEntryView: View {
    let onEntryCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var description: String = ""
    @State private var amount: String = ""
    @State private var type: String = "expense"
    @State private var date = Date()
    @State private var isSaving = false
    @State private var categorizedCategory: String? = nil
    @State private var isCategorizing = false
    
    var body: some View {
        NavigationStack {
            Form {
                TextField("Description", text: $description)
                TextField("Amount", text: $amount)
                Picker("Type", selection: $type) {
                    Text("Expense").tag("expense")
                    Text("Income").tag("income")
                }
                DatePicker("Date", selection: $date, displayedComponents: .date)
                
                if let category = categorizedCategory {
                    HStack {
                        Text("AI Category:")
                        Text(category)
                            .fontWeight(.semibold)
                            .foregroundColor(.blue)
                    }
                }
                
                Button("Categorize with AI") {
                    Task {
                        await categorizeWithAI()
                    }
                }
                .disabled(isCategorizing || description.isEmpty || amount.isEmpty)
            }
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
                    .disabled(isSaving || description.isEmpty || amount.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
        }
    }
    
    private func categorizeWithAI() async {
        guard let amountValue = Double(amount) else { return }
        isCategorizing = true
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        let dateString = formatter.string(from: date)
        
        do {
            let category = try await APIService.shared.categorizeTransaction(
                description: description,
                amount: amountValue,
                type: type,
                date: dateString
            )
            await MainActor.run {
                self.categorizedCategory = category.category
                self.isCategorizing = false
            }
        } catch {
            await MainActor.run {
                self.isCategorizing = false
            }
        }
    }
    
    private func saveEntry() async {
        isSaving = true
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        let dateString = formatter.string(from: date)
        
        do {
            var data: [String: Any?] = [
                "description": description,
                "date": dateString,
                "type": type
            ]
            if let amountValue = Double(amount) { data["amount"] = amountValue }
            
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

