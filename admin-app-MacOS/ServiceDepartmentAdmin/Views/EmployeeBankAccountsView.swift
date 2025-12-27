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
    @State private var error: ErrorState?
    @State private var selectedEmployeeId: String? = nil
    @State private var showCreateModal = false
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
                HStack {
                    Picker("Employee", selection: $selectedEmployeeId) {
                        Text("All Employees").tag(String?.none)
                        ForEach(employees) { employee in
                            Text(employee.name ?? "Unknown").tag(String?.some(employee.id))
                        }
                    }
                    Spacer()
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "plus")
                    }
                }
                .padding()
                .onChange(of: selectedEmployeeId) {
                    // Filter is applied automatically
                }
                
                if isLoading {
                    ProgressView("Loading bank accounts...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadBankAccounts()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if filteredAccounts.isEmpty {
                    EmptyStateView(
                        icon: "creditcard",
                        title: "No Bank Accounts",
                        message: selectedEmployeeId == nil
                            ? "No bank accounts found"
                            : "No bank accounts found for selected employee",
                        actionTitle: "Add Bank Account",
                        action: { showCreateModal = true }
                    )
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
        .sheet(isPresented: $showCreateModal) {
            CreateBankAccountView(onAccountCreated: {
                Task {
                    await loadBankAccounts()
                }
            })
        }
    }
    
    private func loadEmployees() async {
        do {
            let employeesResult = try await APIService.shared.getEmployees()
            await MainActor.run {
                self.employees = employeesResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "EmployeeBankAccountsView.loadEmployees")
        }
    }
    
    private func loadBankAccounts() async {
        isLoading = true
        error = nil
        
        do {
            let accountsResult = try await APIService.shared.getBankAccounts()
            await MainActor.run {
                self.bankAccounts = accountsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EmployeeBankAccountsView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
}

struct CreateBankAccountView: View {
    let onAccountCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var employeeId: String = ""
    @State private var bankName: String = ""
    @State private var accountNumber: String = ""
    @State private var routingNumber: String = ""
    @State private var accountType: String = "checking"
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    @State private var employees: [Employee] = []
    
    var body: some View {
        NavigationStack {
            Form {
                Picker("Employee", selection: $employeeId) {
                    Text("Select Employee").tag("")
                    ForEach(employees) { employee in
                        Text(employee.name ?? "Unknown").tag(employee.id)
                    }
                }
                .disabled(employees.isEmpty)
                
                ValidatedTextField("Bank Name", text: $bankName, rules: [RequiredValidator()])
                
                ValidatedTextField("Account Number", text: $accountNumber, rules: [RequiredValidator()], placeholder: "1234567890")
                
                ValidatedTextField("Routing Number", text: $routingNumber, rules: [RequiredValidator()], placeholder: "123456789")
                
                Picker("Account Type", selection: $accountType) {
                    Text("Checking").tag("checking")
                    Text("Savings").tag("savings")
                    Text("Other").tag("other")
                }
            }
            .navigationTitle("Create Bank Account")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveBankAccount()
                    })
                    .disabled(employeeId.isEmpty || bankName.isEmpty || accountNumber.isEmpty || routingNumber.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating bank account...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onAccountCreated()
                }
            } message: {
                Text("Bank account created successfully")
            }
            .task {
                await loadEmployees()
            }
        }
    }
    
    private func loadEmployees() async {
        do {
            let employeesResult = try await APIService.shared.getEmployees()
            await MainActor.run {
                self.employees = employeesResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CreateBankAccountView")
        }
    }
    
    private func saveBankAccount() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating bank account for employee: \(employeeId)", context: "CreateBankAccountView")
        
        do {
            let data: [String: Any?] = [
                "employee_id": employeeId,
                "bank_name": bankName,
                "account_number": accountNumber,
                "routing_number": routingNumber,
                "account_type": accountType
            ]
            
            _ = try await APIService.shared.createBankAccount(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateBankAccountView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct BankAccountDetailView: View {
    let account: BankAccount
    @State private var isLoading = false
    @State private var fullAccount: BankAccount?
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
                    if let fullAccount = fullAccount {
                        if isEditing {
                            EditBankAccountView(account: fullAccount, onAccountUpdated: {
                                Task { await loadAccountDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullAccount.bankName ?? "Bank Account")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            
                            if let accountNumber = fullAccount.accountNumber {
                                Text("Account: ****\(String(accountNumber.suffix(4)))")
                                    .font(.body)
                            }
                            
                            if let routingNumber = fullAccount.routingNumber {
                                Text("Routing: \(routingNumber)")
                                    .font(.body)
                            }
                            
                            if let accountType = fullAccount.accountType {
                                Text("Type: \(accountType)")
                                    .font(.body)
                            }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading bank account details...")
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
        .navigationTitle("Bank Account")
        .toolbar {
            if !isEditing, fullAccount != nil {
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
        .alert("Delete Bank Account", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteBankAccount()
                }
            }
        } message: {
            Text("Are you sure you want to delete this bank account? This action cannot be undone.")
        }
        .task {
            await loadAccountDetails()
        }
    }
    
    private func loadAccountDetails() async {
        isLoading = true
        do {
            // Use existing account data
            await MainActor.run {
                self.fullAccount = account
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "BankAccountDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteBankAccount() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteBankAccount(id: account.id)
            ErrorLoggingService.shared.logInfo("Deleted bank account: \(account.id)", context: "BankAccountDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "BankAccountDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
}

struct EditBankAccountView: View {
    let account: BankAccount
    let onAccountUpdated: () -> Void
    let onCancel: () -> Void
    @State private var employeeId: String = ""
    @State private var bankName: String = ""
    @State private var accountNumber: String = ""
    @State private var routingNumber: String = ""
    @State private var accountType: String = "checking"
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    @State private var employees: [Employee] = []
    
    var body: some View {
        Form {
            Picker("Employee", selection: $employeeId) {
                Text("Select Employee").tag("")
                ForEach(employees) { employee in
                    Text(employee.name ?? "Unknown").tag(employee.id)
                }
            }
            .disabled(employees.isEmpty)
            
            ValidatedTextField("Bank Name", text: $bankName, rules: [RequiredValidator()])
            
            ValidatedTextField("Account Number", text: $accountNumber, rules: [RequiredValidator()], placeholder: "1234567890")
            
            ValidatedTextField("Routing Number", text: $routingNumber, rules: [RequiredValidator()], placeholder: "123456789")
            
            Picker("Account Type", selection: $accountType) {
                Text("Checking").tag("checking")
                Text("Savings").tag("savings")
                Text("Other").tag("other")
            }
        }
        .navigationTitle("Edit Bank Account")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateBankAccount()
                })
                .disabled(employeeId.isEmpty || bankName.isEmpty || accountNumber.isEmpty || routingNumber.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateBankAccount()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating bank account...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onAccountUpdated()
            }
        } message: {
            Text("Bank account updated successfully")
        }
        .task {
            await loadEmployees()
            populateFields()
        }
    }
    
    private func loadEmployees() async {
        do {
            let employeesResult = try await APIService.shared.getEmployees()
            await MainActor.run {
                self.employees = employeesResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "EditBankAccountView")
        }
    }
    
    private func populateFields() {
        employeeId = account.employeeId ?? ""
        bankName = account.bankName ?? ""
        accountNumber = account.accountNumber ?? ""
        routingNumber = account.routingNumber ?? ""
        accountType = account.accountType ?? "checking"
    }
    
    private func updateBankAccount() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating bank account: \(account.id)", context: "EditBankAccountView")
        
        do {
            let data: [String: Any?] = [
                "employee_id": employeeId,
                "bank_name": bankName,
                "account_number": accountNumber,
                "routing_number": routingNumber,
                "account_type": accountType
            ]
            
            _ = try await APIService.shared.updateBankAccount(id: account.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditBankAccountView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

#Preview {
    EmployeeBankAccountsView()
}

