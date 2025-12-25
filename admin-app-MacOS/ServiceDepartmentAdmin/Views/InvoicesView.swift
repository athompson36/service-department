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
    @State private var errorMessage: String?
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
                } else if let error = errorMessage {
                    Text("Error: \(error)")
                        .foregroundColor(.red)
                        .padding()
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
        errorMessage = nil
        
        do {
            let invoicesResult = try await APIService.shared.getInvoices()
            await MainActor.run {
                self.invoices = invoicesResult
                self.isLoading = false
            }
        } catch {
            await MainActor.run {
                self.errorMessage = error.localizedDescription
                self.isLoading = false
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
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteInvoice() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteInvoice(id: invoice.id)
            await MainActor.run {
                dismiss()
            }
        } catch {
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
    
    var body: some View {
        NavigationStack {
            Form {
                TextField("Customer ID", text: $customerId)
                TextField("Job ID", text: $jobId)
                TextField("Total", text: $total)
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
                    Button("Save") {
                        Task {
                            await saveInvoice()
                        }
                    }
                    .disabled(isSaving || customerId.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
        }
    }
    
    private func saveInvoice() async {
        isSaving = true
        do {
            var data: [String: Any?] = ["customer_id": customerId]
            if !jobId.isEmpty { data["job_id"] = jobId }
            if let totalValue = Double(total) { data["total"] = totalValue }
            data["status"] = status
            
            _ = try await APIService.shared.createInvoice(data: data)
            await MainActor.run {
                dismiss()
                onInvoiceCreated()
            }
        } catch {
            isSaving = false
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
    
    var body: some View {
        Form {
            TextField("Customer ID", text: $customerId)
            TextField("Job ID", text: $jobId)
            TextField("Total", text: $total)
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
                Button("Save") {
                    Task {
                        await updateInvoice()
                    }
                }
                .disabled(isSaving)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .onAppear {
            if let totalValue = invoice.total {
                total = String(format: "%.2f", totalValue)
            }
            status = invoice.status ?? "draft"
        }
    }
    
    private func updateInvoice() async {
        isSaving = true
        do {
            var data: [String: Any?] = [:]
            if !customerId.isEmpty { data["customer_id"] = customerId }
            if !jobId.isEmpty { data["job_id"] = jobId }
            if let totalValue = Double(total) { data["total"] = totalValue }
            data["status"] = status
            
            _ = try await APIService.shared.updateInvoice(id: invoice.id, data: data)
            await MainActor.run {
                onInvoiceUpdated()
            }
        } catch {
            isSaving = false
        }
    }
}

#Preview {
    InvoicesView()
}

