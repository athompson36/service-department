//
//  EmployeeBankAccountsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct EmployeeBankAccountsView: View {
    @State private var bankAccounts: [BankAccount] = []
    @State private var employees: [Employee] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var selectedEmployeeId: String? = nil
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var filteredAccounts: [BankAccount] {
        if let employeeId = selectedEmployeeId {
            return bankAccounts.filter { $0.employeeId == employeeId }
        }
        return bankAccounts
    }
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                Picker("Employee", selection: $selectedEmployeeId) {
                    Text("All Employees").tag(String?.none)
                    ForEach(employees) { employee in
                        Text(employee.name ?? "Unknown").tag(String?.some(employee.id))
                    }
                }
                .padding()
                .onChange(of: selectedEmployeeId) {
                    // Filter is applied automatically
                }
                
                if isLoading {
                    ProgressView("Loading bank accounts...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = errorMessage {
                    Text("Error: \(error)")
                        .foregroundColor(.red)
                        .padding()
                } else {
                    List(filteredAccounts) { account in
                        NavigationLink(destination: BankAccountDetailView(account: account)) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(account.bankName ?? "Bank Account")
                                    .font(.headline)
                                if let accountNumber = account.accountNumber {
                                    Text("****\(String(accountNumber.suffix(4)))")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let routingNumber = account.routingNumber {
                                    Text("Routing: \(routingNumber)")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Bank Accounts")
        .task {
            await loadEmployees()
            await loadBankAccounts()
        }
    }
    
    private func loadEmployees() async {
        do {
            let employeesResult = try await APIService.shared.getEmployees()
            await MainActor.run {
                self.employees = employeesResult
            }
        } catch {
            // Handle error
        }
    }
    
    private func loadBankAccounts() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let accountsResult = try await APIService.shared.getBankAccounts()
            await MainActor.run {
                self.bankAccounts = accountsResult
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

struct BankAccountDetailView: View {
    let account: BankAccount
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(account.bankName ?? "Bank Account")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                    
                    if let accountNumber = account.accountNumber {
                        Text("Account: ****\(String(accountNumber.suffix(4)))")
                            .font(.body)
                    }
                    
                    if let routingNumber = account.routingNumber {
                        Text("Routing: \(routingNumber)")
                            .font(.body)
                    }
                    
                    if let accountType = account.accountType {
                        Text("Type: \(accountType)")
                            .font(.body)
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
    }
}

#Preview {
    EmployeeBankAccountsView()
}

