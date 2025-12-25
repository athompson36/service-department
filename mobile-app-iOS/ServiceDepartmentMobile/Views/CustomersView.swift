//
//  CustomersView.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

struct CustomersView: View {
    @State private var customers: [Customer] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var searchText = ""
    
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
        NavigationView {
            Group {
                if isLoading && customers.isEmpty {
                    ProgressView("Loading customers...")
                } else if let error = errorMessage {
                    VStack {
                        Text("Error: \(error)")
                            .foregroundColor(.red)
                        Button("Retry") {
                            loadCustomers()
                        }
                    }
                } else if filteredCustomers.isEmpty {
                    Text(searchText.isEmpty ? "No customers found" : "No results")
                        .foregroundColor(.secondary)
                } else {
                    List(filteredCustomers) { customer in
                        NavigationLink(destination: CustomerDetailView(customer: customer)) {
                            CustomerRow(customer: customer)
                        }
                    }
                    .searchable(text: $searchText, prompt: "Search customers")
                }
            }
            .navigationTitle("Customers")
            .refreshable {
                await loadCustomersAsync()
            }
            .task {
                await loadCustomersAsync()
            }
        }
    }
    
    private func loadCustomers() {
        Task {
            await loadCustomersAsync()
        }
    }
    
    private func loadCustomersAsync() async {
        isLoading = true
        errorMessage = nil
        
        defer { isLoading = false }
        
        do {
            let response: PaginatedResponse<Customer> = try await APIService.shared.getCustomers()
            customers = response.data
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

struct CustomerRow: View {
    let customer: Customer
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(customer.name ?? "Unnamed Customer")
                .font(.headline)
            if let email = customer.email {
                Text(email)
                    .font(.subheadline)
                    .foregroundColor(.secondary)
            }
            if let phone = customer.phone {
                Text(phone)
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
        }
        .padding(.vertical, 4)
    }
}

struct CustomerDetailView: View {
    let customer: Customer
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(customer.name ?? "Unnamed Customer")
                    .font(.title)
                
                if let email = customer.email {
                    Label(email, systemImage: "envelope")
                }
                
                if let phone = customer.phone {
                    Label(phone, systemImage: "phone")
                }
                
                if let address = customer.address {
                    Label(address, systemImage: "mappin")
                }
            }
            .padding()
        }
        .navigationTitle("Customer Details")
        .navigationBarTitleDisplayMode(.inline)
    }
}


