//
//  QuotesView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct QuotesView: View {
    @State private var quotes: [Quote] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
    var filteredQuotes: [Quote] {
        if searchText.isEmpty {
            return quotes
        }
        return quotes.filter { quote in
            (quote.quoteNumber?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (quote.customerName?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (quote.status?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        VStack {
            HStack {
                TextField("Search quotes...", text: $searchText)
                    .textFieldStyle(.roundedBorder)
                Button(action: { showCreateModal = true }) {
                    Image(systemName: "plus")
                }
            }
            .padding()
            
            if isLoading {
                ProgressView("Loading quotes...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                Text("Error: \(error)")
                    .foregroundColor(.red)
                    .padding()
            } else {
                List(filteredQuotes) { quote in
                    NavigationLink(destination: QuoteDetailView(quote: quote)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(quote.quoteNumber ?? "Quote #\(quote.id)")
                                .font(.headline)
                            if let customerName = quote.customerName {
                                Text(customerName)
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                            if let total = quote.total {
                                Text("$\(String(format: "%.2f", total))")
                                    .font(.subheadline)
                                    .fontWeight(.semibold)
                            }
                            if let status = quote.status {
                                Text(status)
                                    .font(.caption)
                                    .foregroundColor(statusColor(status))
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Quotes")
        .refreshable {
            await loadQuotes()
        }
        .task {
            await loadQuotes()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateQuoteView(onQuoteCreated: {
                Task {
                    await loadQuotes()
                }
            })
        }
    }
    
    private func loadQuotes() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let quotesResult = try await APIService.shared.getQuotes()
            await MainActor.run {
                self.quotes = quotesResult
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
        case "approved", "accepted": return .green
        case "pending": return .orange
        case "rejected", "declined": return .red
        default: return .gray
        }
    }
}

struct QuoteDetailView: View {
    let quote: Quote
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(quote.quoteNumber ?? "Quote Details")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let customerName = quote.customerName {
                    Text("Customer: \(customerName)")
                        .font(.body)
                }
                
                if let total = quote.total {
                    Text("Total: $\(String(format: "%.2f", total))")
                        .font(.headline)
                }
                
                if let status = quote.status {
                    Text("Status: \(status)")
                        .font(.body)
                }
                
                if let validUntil = quote.validUntil {
                    Text("Valid Until: \(validUntil)")
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Quote Details")
    }
}

struct CreateQuoteView: View {
    let onQuoteCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var customerId: String = ""
    @State private var jobId: String = ""
    @State private var total: String = ""
    @State private var isSaving = false
    
    var body: some View {
        NavigationView {
            Form {
                TextField("Customer ID", text: $customerId)
                TextField("Job ID", text: $jobId)
                TextField("Total", text: $total)
            }
            .navigationTitle("Create Quote")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            await saveQuote()
                        }
                    }
                    .disabled(isSaving || customerId.isEmpty)
                }
            }
        }
    }
    
    private func saveQuote() async {
        isSaving = true
        do {
            var data: [String: Any?] = ["customer_id": customerId]
            if !jobId.isEmpty { data["job_id"] = jobId }
            if let totalValue = Double(total) { data["total"] = totalValue }
            
            _ = try await APIService.shared.createQuote(data: data)
            await MainActor.run {
                dismiss()
                onQuoteCreated()
            }
        } catch {
            isSaving = false
        }
    }
}

#Preview {
    QuotesView()
}

