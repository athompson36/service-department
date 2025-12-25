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
    
    var body: some View {
        NavigationView {
            Group {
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
                    List(customers) { customer in
                        NavigationLink(destination: CustomerDetailView(customer: customer)) {
                            CustomerRowView(customer: customer)
                        }
                    }
                    .refreshable {
                        await loadCustomers()
                    }
                }
            }
            .navigationTitle("Customers")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: {}) {
                        Image(systemName: "plus")
                    }
                }
            }
            .task {
                await loadCustomers()
            }
        }
    }
    
    private func loadCustomers() async {
        isLoading = true
        errorMessage = nil
        
        do {
            customers = try await APIService.shared.getCustomers()
        } catch {
            errorMessage = error.localizedDescription
        }
        
        isLoading = false
    }
}

struct CustomerRowView: View {
    let customer: Customer
    
    var body: some View {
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

#Preview {
    CustomersView()
}


