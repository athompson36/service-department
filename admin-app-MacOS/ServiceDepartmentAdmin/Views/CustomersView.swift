//
//  CustomersView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct CustomersView: View {
    @State private var customers: [Customer] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var filteredCustomers: [Customer] {
        if searchText.isEmpty {
            return customers
        }
        return customers.filter { customer in
            (customer.name?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (customer.email?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (customer.phone?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                // Search bar
                HStack {
                    TextField("Search customers...", text: $searchText)
                        .textFieldStyle(.roundedBorder)
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "plus")
                    }
                }
                .padding()
                
                if isLoading {
                    ProgressView("Loading customers...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadCustomers()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if filteredCustomers.isEmpty {
                    EmptyStateView(
                        icon: "person.2",
                        title: "No Customers",
                        message: searchText.isEmpty
                            ? "Add your first customer to get started"
                            : "No customers found matching '\(searchText)'",
                        actionTitle: searchText.isEmpty ? "Add Customer" : nil,
                        action: searchText.isEmpty ? { showCreateModal = true } : nil
                    )
                } else {
                    List(filteredCustomers) { customer in
                        NavigationLink(destination: CustomerDetailView(customer: customer)) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(customer.name ?? "Unnamed Customer")
                                    .font(.headline)
                                if let email = customer.email {
                                    Text(email)
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Customers")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ExportMenu(onExportCSV: {
                    Task {
                        await exportCustomers()
                    }
                })
            }
        }
        .refreshable {
            await loadCustomers()
        }
        .task {
            await loadCustomers()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateCustomerView(onCustomerCreated: {
                Task {
                    await loadCustomers()
                }
            })
        }
    }
    
    private func loadCustomers() async {
        isLoading = true
        error = nil
        
        do {
            let customersResult = try await APIService.shared.getCustomers()
            await MainActor.run {
                self.customers = customersResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CustomersView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
    
    private func exportCustomers() async {
        do {
            let dataToExport = searchText.isEmpty ? customers : filteredCustomers
            let fileURL = try ExportService.shared.exportCustomers(dataToExport)
            await MainActor.run {
                ExportService.shared.presentSavePanel(fileURL: fileURL, fileName: "customers_export") { _ in
                    // Export completed
                }
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CustomersView.exportCustomers")
            await MainActor.run {
                self.error = errorState
            }
        }
    }
}

struct CustomerDetailView: View {
    let customer: Customer
    @State private var isLoading = false
    @State private var fullCustomer: Customer?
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
                    if let fullCustomer = fullCustomer {
                        if isEditing {
                            EditCustomerView(customer: fullCustomer, onCustomerUpdated: {
                                Task { await loadCustomerDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullCustomer.name ?? "Customer Details")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            
                            if let email = fullCustomer.email {
                                Text("Email: \(email)")
                                    .font(.body)
                            }
                            
                            if let phone = fullCustomer.phone {
                                Text("Phone: \(phone)")
                                    .font(.body)
                            }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading customer details...")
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
        .navigationTitle("Customer Details")
        .toolbar {
            if !isEditing, fullCustomer != nil {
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
        .alert("Delete Customer", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteCustomer()
                }
            }
        } message: {
            Text("Are you sure you want to delete this customer? This action cannot be undone.")
        }
        .task {
            await loadCustomerDetails()
        }
    }
    
    private func loadCustomerDetails() async {
        isLoading = true
        do {
            let customerDetails = try await APIService.shared.getCustomer(id: customer.id)
            await MainActor.run {
                self.fullCustomer = customerDetails
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CustomerDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteCustomer() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteCustomer(id: customer.id)
            ErrorLoggingService.shared.logInfo("Deleted customer: \(customer.id)", context: "CustomerDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CustomerDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
}

struct CreateCustomerView: View {
    let onCustomerCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var name: String = ""
    @State private var email: String = ""
    @State private var phone: String = ""
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        NavigationStack {
            Form {
                ValidatedTextField("Name", text: $name, rules: [RequiredValidator()])
                ValidatedTextField("Email", text: $email, rules: [EmailValidator()], placeholder: "customer@example.com")
                ValidatedTextField("Phone", text: $phone, rules: [PhoneValidator()], placeholder: "(555) 123-4567")
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveCustomer()
                    })
                    .disabled(name.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Saving customer...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onCustomerCreated()
                }
            } message: {
                Text("Customer created successfully")
            }
        }
    }
    
    private func saveCustomer() async {
        isSaving = true
        error = nil
        
        // Log the operation
        ErrorLoggingService.shared.logInfo("Creating customer: \(name)", context: "CreateCustomerView")
        
        do {
            _ = try await APIService.shared.createCustomer(data: [
                "name": name,
                "email": email.isEmpty ? nil : email,
                "phone": phone.isEmpty ? nil : phone
            ])
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateCustomerView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct EditCustomerView: View {
    let customer: Customer
    let onCustomerUpdated: () -> Void
    let onCancel: () -> Void
    @State private var name: String = ""
    @State private var email: String = ""
    @State private var phone: String = ""
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        Form {
            ValidatedTextField("Name", text: $name, rules: [RequiredValidator()])
            ValidatedTextField("Email", text: $email, rules: [EmailValidator()], placeholder: "customer@example.com")
            ValidatedTextField("Phone", text: $phone, rules: [PhoneValidator()], placeholder: "(555) 123-4567")
        }
        .navigationTitle("Edit Customer")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateCustomer()
                })
                .disabled(name.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateCustomer()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating customer...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onCustomerUpdated()
            }
        } message: {
            Text("Customer updated successfully")
        }
        .onAppear {
            name = customer.name ?? ""
            email = customer.email ?? ""
            phone = customer.phone ?? ""
        }
    }
    
    private func updateCustomer() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating customer: \(customer.id)", context: "EditCustomerView")
        
        do {
            _ = try await APIService.shared.updateCustomer(id: customer.id, data: [
                "name": name,
                "email": email.isEmpty ? nil : email,
                "phone": phone.isEmpty ? nil : phone
            ])
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditCustomerView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

#Preview {
    CustomersView()
}

