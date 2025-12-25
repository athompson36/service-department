//
//  EmployeesView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct EmployeesView: View {
    @State private var employees: [Employee] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
    var filteredEmployees: [Employee] {
        if searchText.isEmpty {
            return employees
        }
        return employees.filter { employee in
            (employee.name?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (employee.email?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        VStack {
            // Search bar
            HStack {
                TextField("Search employees...", text: $searchText)
                    .textFieldStyle(.roundedBorder)
                Button(action: { showCreateModal = true }) {
                    Image(systemName: "plus")
                }
            }
            .padding()
            
            if isLoading {
                ProgressView("Loading employees...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                VStack {
                    Text("Error: \(error)")
                        .foregroundColor(.red)
                    Button("Retry") {
                        Task {
                            await loadEmployees()
                        }
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                List(filteredEmployees) { employee in
                    NavigationLink(destination: EmployeeDetailView(employee: employee)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(employee.name ?? "Unnamed Employee")
                                .font(.headline)
                            if let email = employee.email {
                                Text(email)
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Employees")
        .refreshable {
            await loadEmployees()
        }
        .task {
            await loadEmployees()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateEmployeeView(onEmployeeCreated: {
                Task {
                    await loadEmployees()
                }
            })
        }
    }
    
    private func loadEmployees() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let employeesResult = try await APIService.shared.getEmployees()
            await MainActor.run {
                self.employees = employeesResult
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

struct EmployeeDetailView: View {
    let employee: Employee
    @State private var isLoading = false
    @State private var fullEmployee: Employee?
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let fullEmployee = fullEmployee {
                    Text(fullEmployee.name ?? "Employee Details")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                    
                    if let email = fullEmployee.email {
                        Text("Email: \(email)")
                            .font(.body)
                    }
                    
                    if let phone = fullEmployee.phone {
                        Text("Phone: \(phone)")
                            .font(.body)
                    }
                } else if isLoading {
                    ProgressView()
                } else {
                    Text("Loading employee details...")
                }
            }
            .padding()
        }
        .navigationTitle("Employee Details")
        .task {
            await loadEmployeeDetails()
        }
    }
    
    private func loadEmployeeDetails() async {
        isLoading = true
        do {
            let employeeDetails = try await APIService.shared.getEmployee(id: employee.id)
            await MainActor.run {
                self.fullEmployee = employeeDetails
                self.isLoading = false
            }
        } catch {
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
}

struct CreateEmployeeView: View {
    let onEmployeeCreated: () -> Void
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
            .navigationTitle("Create Employee")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            await saveEmployee()
                        }
                    }
                    .disabled(isSaving || name.isEmpty)
                }
            }
        }
    }
    
    private func saveEmployee() async {
        isSaving = true
        do {
            _ = try await APIService.shared.createEmployee(data: [
                "name": name,
                "email": email.isEmpty ? nil : email,
                "phone": phone.isEmpty ? nil : phone
            ])
            await MainActor.run {
                dismiss()
                onEmployeeCreated()
            }
        } catch {
            isSaving = false
        }
    }
}

#Preview {
    EmployeesView()
}

