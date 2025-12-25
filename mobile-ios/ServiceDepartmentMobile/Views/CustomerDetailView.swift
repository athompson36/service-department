//
//  CustomerDetailView.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

struct CustomerDetailView: View {
    let customer: Customer
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(customer.name ?? "Customer Details")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let email = customer.email {
                    Text("Email: \(email)")
                        .font(.body)
                }
                
                if let phone = customer.phone {
                    Text("Phone: \(phone)")
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Customer Details")
        .navigationBarTitleDisplayMode(.inline)
    }
}

#Preview {
    NavigationView {
        CustomerDetailView(customer: Customer(id: "1", name: "John Doe", email: "john@example.com"))
    }
}


