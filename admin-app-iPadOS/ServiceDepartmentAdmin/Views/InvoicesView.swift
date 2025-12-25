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
        VStack {
            TextField("Search invoices...", text: $searchText)
                .textFieldStyle(.roundedBorder)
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
        .navigationTitle("Invoices")
        .refreshable {
            await loadInvoices()
        }
        .task {
            await loadInvoices()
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
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(invoice.invoiceNumber ?? "Invoice Details")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let customerName = invoice.customerName {
                    Text("Customer: \(customerName)")
                        .font(.body)
                }
                
                if let total = invoice.total {
                    Text("Total: $\(String(format: "%.2f", total))")
                        .font(.headline)
                }
                
                if let status = invoice.status {
                    Text("Status: \(status)")
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Invoice Details")
    }
}

#Preview {
    InvoicesView()
}

