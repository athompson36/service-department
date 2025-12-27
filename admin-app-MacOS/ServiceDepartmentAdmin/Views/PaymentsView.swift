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
    @State private var error: ErrorState?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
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
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                HStack {
                    TextField("Search payments...", text: $searchText)
                        .textFieldStyle(.roundedBorder)
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "plus")
                    }
                }
                .padding()
                
                if isLoading {
                    ProgressView("Loading payments...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadPayments()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if filteredPayments.isEmpty {
                    EmptyStateView(
                        icon: "creditcard",
                        title: "No Payments",
                        message: searchText.isEmpty
                            ? "Record your first payment to get started"
                            : "No payments found matching '\(searchText)'",
                        actionTitle: searchText.isEmpty ? "Record Payment" : nil,
                        action: searchText.isEmpty ? { showCreateModal = true } : nil
                    )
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
        }
        .navigationTitle("Payments")
        .refreshable {
            await loadPayments()
        }
        .task {
            await loadPayments()
        }
        .sheet(isPresented: $showCreateModal) {
            CreatePaymentView(onPaymentCreated: {
                Task { await loadPayments() }
            })
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
        }
    }
    
    private func loadPayments() async {
        isLoading = true
        error = nil
        
        do {
            let paymentsResult = try await APIService.shared.getPayments()
            await MainActor.run {
                self.payments = paymentsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "PaymentsView")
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

struct PaymentDetailView: View {
    let payment: Payment
    @State private var isLoading = false
    @State private var fullPayment: Payment?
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
                    if let fullPayment = fullPayment {
                        if isEditing {
                            EditPaymentView(payment: fullPayment, onPaymentUpdated: {
                                Task { await loadPaymentDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text("Payment Details")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            if let amount = fullPayment.amount {
                                Text("Amount: $\(String(format: "%.2f", amount))")
                                    .font(.headline)
                            }
                            if let invoiceNumber = fullPayment.invoiceNumber { Text("Invoice: \(invoiceNumber)") }
                            if let customerName = fullPayment.customerName { Text("Customer: \(customerName)") }
                            if let method = fullPayment.paymentMethod { Text("Method: \(method)") }
                            if let date = fullPayment.paymentDate { Text("Date: \(date)") }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading payment details...")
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
        .navigationTitle("Payment Details")
        .toolbar {
            if !isEditing, fullPayment != nil {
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
        .alert("Delete Payment", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deletePayment()
                }
            }
        } message: {
            Text("Are you sure you want to delete this payment? This action cannot be undone.")
        }
        .task {
            await loadPaymentDetails()
        }
    }
    
    private func loadPaymentDetails() async {
        isLoading = true
        do {
            let paymentDetails = try await APIService.shared.getPayment(id: payment.id)
            await MainActor.run {
                self.fullPayment = paymentDetails
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "PaymentDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deletePayment() async {
        isDeleting = true
        do {
            try await APIService.shared.deletePayment(id: payment.id)
            ErrorLoggingService.shared.logInfo("Deleted payment: \(payment.id)", context: "PaymentDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "PaymentDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
}

struct CreatePaymentView: View {
    let onPaymentCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var invoiceId: String = ""
    @State private var amount: String = ""
    @State private var paymentMethod: String = "cash"
    @State private var paymentDate = Date()
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    @State private var invoices: [Invoice] = []
    
    var body: some View {
        NavigationStack {
            Form {
                Picker("Invoice", selection: $invoiceId) {
                    Text("Select Invoice").tag("")
                    ForEach(invoices) { invoice in
                        Text(invoice.invoiceNumber ?? "Invoice #\(invoice.id)").tag(invoice.id)
                    }
                }
                .disabled(invoices.isEmpty)
                
                ValidatedTextField("Amount", text: $amount, rules: [RequiredValidator(), NumberValidator(min: 0.01)], placeholder: "0.00")
                
                Picker("Payment Method", selection: $paymentMethod) {
                    Text("Cash").tag("cash")
                    Text("Check").tag("check")
                    Text("Credit Card").tag("credit_card")
                    Text("Bank Transfer").tag("bank_transfer")
                }
                
                DatePicker("Payment Date", selection: $paymentDate, displayedComponents: .date)
            }
            .navigationTitle("Create Payment")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await savePayment()
                    })
                    .disabled(invoiceId.isEmpty || amount.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Recording payment...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onPaymentCreated()
                }
            } message: {
                Text("Payment recorded successfully")
            }
            .task {
                await loadInvoices()
            }
        }
    }
    
    private func loadInvoices() async {
        do {
            let invoicesResult = try await APIService.shared.getInvoices()
            await MainActor.run {
                self.invoices = invoicesResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CreatePaymentView")
        }
    }
    
    private func savePayment() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating payment for invoice: \(invoiceId)", context: "CreatePaymentView")
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            var data: [String: Any?] = [
                "invoice_id": invoiceId,
                "payment_method": paymentMethod,
                "payment_date": formatter.string(from: paymentDate)
            ]
            if let amountValue = Double(amount) { data["amount"] = amountValue }
            
            _ = try await APIService.shared.createPayment(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreatePaymentView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct EditPaymentView: View {
    let payment: Payment
    let onPaymentUpdated: () -> Void
    let onCancel: () -> Void
    @State private var invoiceId: String = ""
    @State private var amount: String = ""
    @State private var paymentMethod: String = "cash"
    @State private var paymentDate = Date()
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    @State private var invoices: [Invoice] = []
    
    var body: some View {
            Form {
                Picker("Invoice", selection: $invoiceId) {
                    Text("Select Invoice").tag("")
                    ForEach(invoices) { invoice in
                        Text("Invoice #\(invoice.invoiceNumber ?? invoice.id) - \(formatCurrency(invoice.total))").tag(invoice.id)
                    }
                }
                .disabled(invoices.isEmpty)
                
                ValidatedTextField("Amount", text: $amount, rules: [RequiredValidator(), NumberValidator(min: 0.01)], placeholder: "0.00")
            Picker("Payment Method", selection: $paymentMethod) {
                Text("Cash").tag("cash")
                Text("Check").tag("check")
                Text("Credit Card").tag("credit_card")
                Text("Bank Transfer").tag("bank_transfer")
            }
            DatePicker("Payment Date", selection: $paymentDate, displayedComponents: .date)
        }
        .navigationTitle("Edit Payment")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updatePayment()
                })
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updatePayment()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating payment...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onPaymentUpdated()
            }
        } message: {
            Text("Payment updated successfully")
        }
        .task {
            await loadInvoices()
            populateFields()
        }
    }
    
    private func loadInvoices() async {
        do {
            let invoicesResult = try await APIService.shared.getInvoices()
            await MainActor.run {
                self.invoices = invoicesResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "EditPaymentView")
        }
    }
    
    private func populateFields() {
        invoiceId = payment.invoiceId ?? ""
        if let amountValue = payment.amount {
            amount = String(format: "%.2f", amountValue)
        }
        paymentMethod = payment.paymentMethod ?? "cash"
        if let dateString = payment.paymentDate {
            let formatter = ISO8601DateFormatter()
            if let date = formatter.date(from: dateString) {
                paymentDate = date
            }
        }
    }
    
    private func formatCurrency(_ amount: Double?) -> String {
        guard let amount = amount else { return "$0.00" }
        return String(format: "$%.2f", amount)
    }
    
    private func updatePayment() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating payment: \(payment.id)", context: "EditPaymentView")
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            var data: [String: Any?] = [
                "payment_method": paymentMethod,
                "payment_date": formatter.string(from: paymentDate)
            ]
            if !invoiceId.isEmpty { data["invoice_id"] = invoiceId }
            if let amountValue = Double(amount) { data["amount"] = amountValue }
            
            _ = try await APIService.shared.updatePayment(id: payment.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditPaymentView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

#Preview {
    PaymentsView()
}

