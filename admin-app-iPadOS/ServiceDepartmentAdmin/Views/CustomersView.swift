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
    @State private var errorMessage: String?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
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
            } else if let error = errorMessage {
                VStack {
                    Text("Error: \(error)")
                        .foregroundColor(.red)
                    Button("Retry") {
                        Task {
                            await loadCustomers()
                        }
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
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
        .navigationTitle("Customers")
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
        errorMessage = nil
        
        do {
            let customersResult = try await APIService.shared.getCustomers()
            await MainActor.run {
                self.customers = customersResult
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

struct CustomerDetailView: View {
    let customer: Customer
    @State private var isLoading = false
    @State private var fullCustomer: Customer?
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let fullCustomer = fullCustomer {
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
                } else if isLoading {
                    ProgressView()
                } else {
                    Text("Loading customer details...")
                }
            }
            .padding()
        }
        .navigationTitle("Customer Details")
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
            await MainActor.run {
                self.isLoading = false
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
    
    var body: some View {
        NavigationView {
            Form {
                TextField("Name", text: $name)
                TextField("Email", text: $email)
                TextField("Phone", text: $phone)
            }
            .navigationTitle("Create Customer")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            await saveCustomer()
                        }
                    }
                    .disabled(isSaving || name.isEmpty)
                }
            }
        }
    }
    
    private func saveCustomer() async {
        isSaving = true
        do {
            _ = try await APIService.shared.createCustomer(data: [
                "name": name,
                "email": email.isEmpty ? nil : email,
                "phone": phone.isEmpty ? nil : phone
            ])
            await MainActor.run {
                dismiss()
                onCustomerCreated()
            }
        } catch {
            // Handle error
            isSaving = false
        }
    }
}

#Preview {
    CustomersView()
}

