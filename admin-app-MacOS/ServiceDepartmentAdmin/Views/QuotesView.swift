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
    @State private var error: ErrorState?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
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
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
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
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadQuotes()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if filteredQuotes.isEmpty {
                    EmptyStateView(
                        icon: "doc.text",
                        title: "No Quotes",
                        message: searchText.isEmpty
                            ? "Create your first quote to get started"
                            : "No quotes found matching '\(searchText)'",
                        actionTitle: searchText.isEmpty ? "Create Quote" : nil,
                        action: searchText.isEmpty ? { showCreateModal = true } : nil
                    )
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
        error = nil
        
        do {
            let quotesResult = try await APIService.shared.getQuotes()
            await MainActor.run {
                self.quotes = quotesResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "QuotesView")
            await MainActor.run {
                self.error = errorState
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
    @State private var isLoading = false
    @State private var fullQuote: Quote?
    @State private var isEditing = false
    @State private var showDeleteConfirmation = false
    @State private var isDeleting = false
    @Environment(\.dismiss) var dismiss
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if let fullQuote = fullQuote {
                        if isEditing {
                            EditQuoteView(quote: fullQuote, onQuoteUpdated: {
                                Task { await loadQuoteDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullQuote.quoteNumber ?? "Quote Details")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            if let customerName = fullQuote.customerName { Text("Customer: \(customerName)") }
                            if let total = fullQuote.total { Text("Total: $\(String(format: "%.2f", total))").font(.headline) }
                            if let status = fullQuote.status { Text("Status: \(status)") }
                            if let validUntil = fullQuote.validUntil { Text("Valid Until: \(validUntil)") }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading quote details...")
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
        .navigationTitle("Quote Details")
        .toolbar {
            if !isEditing, fullQuote != nil {
                ToolbarItem(placement: .primaryAction) {
                    HStack {
                        Button("Edit") {
                            isEditing = true
                        }
                        Button("Delete") {
                            showDeleteConfirmation = true
                        }
                        .foregroundColor(.red)
                    }
                }
            }
        }
        .alert("Delete Quote", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteQuote()
                }
            }
        } message: {
            Text("Are you sure you want to delete this quote? This action cannot be undone.")
        }
        .task {
            await loadQuoteDetails()
        }
    }
    
    private func loadQuoteDetails() async {
        isLoading = true
        do {
            let quoteDetails = try await APIService.shared.getQuote(id: quote.id)
            await MainActor.run {
                self.fullQuote = quoteDetails
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "QuoteDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteQuote() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteQuote(id: quote.id)
            ErrorLoggingService.shared.logInfo("Deleted quote: \(quote.id)", context: "QuoteDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "QuoteDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
}

struct CreateQuoteView: View {
    let onQuoteCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var customerId: String = ""
    @State private var jobId: String = ""
    @State private var total: String = ""
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    @State private var customers: [Customer] = []
    @State private var jobs: [Job] = []
    
    var body: some View {
        NavigationStack {
            Form {
                Picker("Customer", selection: $customerId) {
                    Text("Select Customer").tag("")
                    ForEach(customers) { customer in
                        Text(customer.name ?? "Unknown").tag(customer.id)
                    }
                }
                .disabled(customers.isEmpty)
                
                Picker("Job (Optional)", selection: $jobId) {
                    Text("No Job").tag("")
                    ForEach(jobs) { job in
                        Text(job.title ?? "Untitled Job").tag(job.id)
                    }
                }
                .disabled(jobs.isEmpty)
                
                ValidatedTextField("Total", text: $total, rules: [NumberValidator(min: 0, allowEmpty: true)], placeholder: "0.00")
            }
            .navigationTitle("Create Quote")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveQuote()
                    })
                    .disabled(customerId.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating quote...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onQuoteCreated()
                }
            } message: {
                Text("Quote created successfully")
            }
            .task {
                await loadCustomers()
                await loadJobs()
            }
        }
    }
    
    private func loadCustomers() async {
        do {
            let customersResult = try await APIService.shared.getCustomers()
            await MainActor.run {
                self.customers = customersResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CreateQuoteView")
        }
    }
    
    private func loadJobs() async {
        do {
            let jobsResult = try await APIService.shared.getJobs()
            await MainActor.run {
                self.jobs = jobsResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CreateQuoteView")
        }
    }
    
    private func saveQuote() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating quote for customer: \(customerId)", context: "CreateQuoteView")
        
        do {
            var data: [String: Any?] = ["customer_id": customerId]
            if !jobId.isEmpty { data["job_id"] = jobId }
            if let totalValue = Double(total) { data["total"] = totalValue }
            
            _ = try await APIService.shared.createQuote(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateQuoteView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct EditQuoteView: View {
    let quote: Quote
    let onQuoteUpdated: () -> Void
    let onCancel: () -> Void
    @State private var customerId: String = ""
    @State private var jobId: String = ""
    @State private var total: String = ""
    @State private var status: String = "pending"
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    @State private var customers: [Customer] = []
    @State private var jobs: [Job] = []
    
    var body: some View {
        Form {
            Picker("Customer", selection: $customerId) {
                Text("Select Customer").tag("")
                ForEach(customers) { customer in
                    Text(customer.name ?? "Unknown").tag(customer.id)
                }
            }
            .disabled(customers.isEmpty)
            
            Picker("Job (Optional)", selection: $jobId) {
                Text("No Job").tag("")
                ForEach(jobs) { job in
                    Text(job.title ?? "Untitled Job").tag(job.id)
                }
            }
            .disabled(jobs.isEmpty)
            
            ValidatedTextField("Total", text: $total, rules: [NumberValidator(min: 0, allowEmpty: true)], placeholder: "0.00")
            Picker("Status", selection: $status) {
                Text("Pending").tag("pending")
                Text("Approved").tag("approved")
                Text("Rejected").tag("rejected")
            }
        }
        .navigationTitle("Edit Quote")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateQuote()
                })
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateQuote()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating quote...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onQuoteUpdated()
            }
        } message: {
            Text("Quote updated successfully")
        }
    }
    
    private func updateQuote() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating quote: \(quote.id)", context: "EditQuoteView")
        
        do {
            var data: [String: Any?] = [:]
            if !customerId.isEmpty { data["customer_id"] = customerId }
            if !jobId.isEmpty { data["job_id"] = jobId }
            if let totalValue = Double(total) { data["total"] = totalValue }
            data["status"] = status
            
            _ = try await APIService.shared.updateQuote(id: quote.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditQuoteView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

#Preview {
    QuotesView()
}

