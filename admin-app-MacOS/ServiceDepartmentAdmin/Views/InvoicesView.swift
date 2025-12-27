//
//  InvoicesView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct InvoicesView: View {
    @State private var invoices: [Invoice] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var filteredInvoices: [Invoice] {
        if searchText.isEmpty {
            return invoices
        }
        return invoices.filter { invoice in
            (invoice.invoiceNumber?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (invoice.customerName?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                HStack {
                    TextField("Search invoices...", text: $searchText)
                        .textFieldStyle(.roundedBorder)
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "plus")
                    }
                }
                .padding()
                
                if isLoading {
                    ProgressView("Loading invoices...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadInvoices()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if filteredInvoices.isEmpty {
                    EmptyStateView(
                        icon: "doc.text",
                        title: "No Invoices",
                        message: searchText.isEmpty
                            ? "Create your first invoice to get started"
                            : "No invoices found matching '\(searchText)'",
                        actionTitle: searchText.isEmpty ? "Create Invoice" : nil,
                        action: searchText.isEmpty ? { showCreateModal = true } : nil
                    )
                } else {
                    List(filteredInvoices) { invoice in
                        NavigationLink(destination: InvoiceDetailView(invoice: invoice)) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(invoice.invoiceNumber ?? "Invoice #\(invoice.id)")
                                    .font(.headline)
                                if let customerName = invoice.customerName {
                                    Text(customerName)
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let total = invoice.total {
                                    Text("$\(String(format: "%.2f", total))")
                                        .font(.subheadline)
                                        .fontWeight(.semibold)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Invoices")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ExportMenu(onExportCSV: {
                    Task {
                        await exportInvoices()
                    }
                })
            }
        }
        .refreshable {
            await loadInvoices()
        }
        .task {
            await loadInvoices()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateInvoiceView(onInvoiceCreated: {
                Task {
                    await loadInvoices()
                }
            })
        }
    }
    
    private func loadInvoices() async {
        isLoading = true
        error = nil
        
        do {
            let invoicesResult = try await APIService.shared.getInvoices()
            await MainActor.run {
                self.invoices = invoicesResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "InvoicesView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
    
    private func exportInvoices() async {
        do {
            let dataToExport = searchText.isEmpty ? invoices : filteredInvoices
            let fileURL = try ExportService.shared.exportInvoices(dataToExport)
            await MainActor.run {
                ExportService.shared.presentSavePanel(fileURL: fileURL, fileName: "invoices_export") { _ in
                    // Export completed
                }
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "InvoicesView.exportInvoices")
            await MainActor.run {
                self.error = errorState
            }
        }
    }
}

struct InvoiceDetailView: View {
    let invoice: Invoice
    @State private var isLoading = false
    @State private var fullInvoice: Invoice?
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
                    if let fullInvoice = fullInvoice {
                        if isEditing {
                            EditInvoiceView(invoice: fullInvoice, onInvoiceUpdated: {
                                Task { await loadInvoiceDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullInvoice.invoiceNumber ?? "Invoice Details")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            if let customerName = fullInvoice.customerName { Text("Customer: \(customerName)") }
                            if let total = fullInvoice.total { Text("Total: $\(String(format: "%.2f", total))").font(.headline) }
                            if let status = fullInvoice.status { Text("Status: \(status)") }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading invoice details...")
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
        .navigationTitle("Invoice Details")
        .toolbar {
            if !isEditing, fullInvoice != nil {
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
        .alert("Delete Invoice", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteInvoice()
                }
            }
        } message: {
            Text("Are you sure you want to delete this invoice? This action cannot be undone.")
        }
        .task {
            await loadInvoiceDetails()
        }
    }
    
    private func loadInvoiceDetails() async {
        isLoading = true
        do {
            let invoiceDetails = try await APIService.shared.getInvoice(id: invoice.id)
            await MainActor.run {
                self.fullInvoice = invoiceDetails
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "InvoiceDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteInvoice() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteInvoice(id: invoice.id)
            ErrorLoggingService.shared.logInfo("Deleted invoice: \(invoice.id)", context: "InvoiceDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "InvoiceDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
}

struct CreateInvoiceView: View {
    let onInvoiceCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var customerId: String = ""
    @State private var jobId: String = ""
    @State private var total: String = ""
    @State private var status: String = "draft"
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
                
                Picker("Status", selection: $status) {
                    Text("Draft").tag("draft")
                    Text("Sent").tag("sent")
                    Text("Paid").tag("paid")
                }
            }
            .navigationTitle("Create Invoice")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveInvoice()
                    })
                    .disabled(customerId.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating invoice...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onInvoiceCreated()
                }
            } message: {
                Text("Invoice created successfully")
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
            ErrorLoggingService.shared.log(error, context: "CreateInvoiceView")
        }
    }
    
    private func loadJobs() async {
        do {
            let jobsResult = try await APIService.shared.getJobs()
            await MainActor.run {
                self.jobs = jobsResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CreateInvoiceView")
        }
    }
    
    private func saveInvoice() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating invoice for customer: \(customerId)", context: "CreateInvoiceView")
        
        do {
            var data: [String: Any?] = ["customer_id": customerId]
            if !jobId.isEmpty { data["job_id"] = jobId }
            if let totalValue = Double(total) { data["total"] = totalValue }
            data["status"] = status
            
            _ = try await APIService.shared.createInvoice(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateInvoiceView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct EditInvoiceView: View {
    let invoice: Invoice
    let onInvoiceUpdated: () -> Void
    let onCancel: () -> Void
    @State private var customerId: String = ""
    @State private var jobId: String = ""
    @State private var total: String = ""
    @State private var status: String = "draft"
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
                Text("Draft").tag("draft")
                Text("Sent").tag("sent")
                Text("Paid").tag("paid")
            }
        }
        .navigationTitle("Edit Invoice")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateInvoice()
                })
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateInvoice()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating invoice...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onInvoiceUpdated()
            }
        } message: {
            Text("Invoice updated successfully")
        }
        .task {
            await loadCustomers()
            await loadJobs()
            populateFields()
        }
    }
    
    private func loadCustomers() async {
        do {
            let customersResult = try await APIService.shared.getCustomers()
            await MainActor.run {
                self.customers = customersResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "EditInvoiceView")
        }
    }
    
    private func loadJobs() async {
        do {
            let jobsResult = try await APIService.shared.getJobs()
            await MainActor.run {
                self.jobs = jobsResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "EditInvoiceView")
        }
    }
    
    private func populateFields() {
        customerId = invoice.customerId ?? ""
        jobId = invoice.jobId ?? ""
        status = invoice.status ?? "draft"
        if let totalValue = invoice.total {
            total = String(format: "%.2f", totalValue)
        }
    }
    
    private func updateInvoice() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating invoice: \(invoice.id)", context: "EditInvoiceView")
        
        do {
            var data: [String: Any?] = [:]
            if !customerId.isEmpty { data["customer_id"] = customerId }
            if !jobId.isEmpty { data["job_id"] = jobId }
            if let totalValue = Double(total) { data["total"] = totalValue }
            data["status"] = status
            
            _ = try await APIService.shared.updateInvoice(id: invoice.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditInvoiceView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

#Preview {
    InvoicesView()
}

