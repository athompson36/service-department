//
//  PaymentsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct PaymentsView: View {
    @State private var payments: [Payment] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var searchText: String = ""
    
    var filteredPayments: [Payment] {
        if searchText.isEmpty {
            return payments
        }
        return payments.filter { payment in
            (payment.invoiceNumber?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (payment.customerName?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (payment.paymentMethod?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        VStack {
            TextField("Search payments...", text: $searchText)
                .textFieldStyle(.roundedBorder)
                .padding()
            
            if isLoading {
                ProgressView("Loading payments...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                Text("Error: \(error)")
                    .foregroundColor(.red)
                    .padding()
            } else {
                List(filteredPayments) { payment in
                    NavigationLink(destination: PaymentDetailView(payment: payment)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("$\(String(format: "%.2f", payment.amount ?? 0))")
                                .font(.headline)
                            if let invoiceNumber = payment.invoiceNumber {
                                Text("Invoice: \(invoiceNumber)")
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                            if let customerName = payment.customerName {
                                Text(customerName)
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                            if let date = payment.paymentDate {
                                Text(formatDate(date))
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Payments")
        .refreshable {
            await loadPayments()
        }
        .task {
            await loadPayments()
        }
    }
    
    private func loadPayments() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let paymentsResult = try await APIService.shared.getPayments()
            await MainActor.run {
                self.payments = paymentsResult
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

struct PaymentDetailView: View {
    let payment: Payment
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Payment Details")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let amount = payment.amount {
                    Text("Amount: $\(String(format: "%.2f", amount))")
                        .font(.headline)
                }
                
                if let invoiceNumber = payment.invoiceNumber {
                    Text("Invoice: \(invoiceNumber)")
                        .font(.body)
                }
                
                if let customerName = payment.customerName {
                    Text("Customer: \(customerName)")
                        .font(.body)
                }
                
                if let method = payment.paymentMethod {
                    Text("Method: \(method)")
                        .font(.body)
                }
                
                if let date = payment.paymentDate {
                    Text("Date: \(date)")
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Payment Details")
    }
}

#Preview {
    PaymentsView()
}

