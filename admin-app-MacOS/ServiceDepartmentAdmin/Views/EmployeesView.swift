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
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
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
        NavigationStack {
            ZStack {
                theme.background(for: scheme).ignoresSafeArea()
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
                    Task { await loadEmployees() }
                })
                .formStyle(.grouped)
                .scrollContentBackground(.hidden)
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
            }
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
    @State private var isEditing = false
    @State private var errorMessage: String?
    @State private var showSuccessAlert = false
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    // Editable fields
    @State private var name: String = ""
    @State private var email: String = ""
    @State private var phone: String = ""
    @State private var employeeId: String = ""
    @State private var role: String = "staff"
    @State private var isActive: Bool = true
    @State private var hireDate: Date?
    @State private var terminationDate: Date?
    @State private var hourlyRate: String = ""
    @State private var salary: String = ""
    @State private var payType: String = ""
    @State private var addressLine1: String = ""
    @State private var addressLine2: String = ""
    @State private var city: String = ""
    @State private var state: String = ""
    @State private var postalCode: String = ""
    @State private var emergencyContactName: String = ""
    @State private var emergencyContactPhone: String = ""
    @State private var isSaving = false
    
    @ViewBuilder
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            Group {
                if isLoading && fullEmployee == nil {
                    ProgressView("Loading employee details...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let fullEmployee = fullEmployee {
                    employeeForm(employee: fullEmployee)
                } else {
                    ContentUnavailableView("Employee Not Found", systemImage: "person.fill.questionmark", description: Text("Unable to load employee details"))
                }
            }
            .padding()
            .background(theme.surface(for: scheme))
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .shadow(color: .black.opacity(0.06), radius: 8, y: 4)
        }
        .task {
            await loadEmployeeDetails()
        }
    }
    
    @ViewBuilder
    private func employeeForm(employee: Employee) -> some View {
        Form {
            basicInformationSection(employee: employee)
            employmentInformationSection(employee: employee)
            addressSection(employee: employee)
            emergencyContactSection(employee: employee)
            additionalInformationSection(employee: employee)
            jobAssignmentsSection(employee: employee)
        }
        .navigationTitle(employee.name ?? "Employee Details")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                if isEditing {
                    HStack {
                        Button("Cancel") {
                            cancelEditing()
                        }
                        Button("Save") {
                            Task {
                                await saveEmployee()
                            }
                        }
                        .disabled(isSaving)
                    }
                } else {
                    Button("Edit") {
                        startEditing()
                    }
                }
            }
        }
        .alert("Error", isPresented: .constant(errorMessage != nil)) {
            Button("OK") {
                errorMessage = nil
            }
        } message: {
            if let error = errorMessage {
                Text(error)
            }
        }
        .alert("Success", isPresented: $showSuccessAlert) {
            Button("OK") { }
        } message: {
            Text("Employee updated successfully")
        }
    }
    
    @ViewBuilder
    private func basicInformationSection(employee: Employee) -> some View {
        Section("Basic Information") {
            if isEditing {
                TextField("Name", text: $name)
                TextField("Email", text: $email)
                TextField("Phone", text: $phone)
                TextField("Employee ID", text: $employeeId)
                Picker("Role", selection: $role) {
                    Text("Staff").tag("staff")
                    Text("Admin").tag("admin")
                }
                Toggle("Active", isOn: $isActive)
            } else {
                LabeledContent("Name", value: employee.name ?? "N/A")
                LabeledContent("Email", value: employee.email ?? "N/A")
                LabeledContent("Phone", value: employee.phone ?? "N/A")
                if let empId = employee.employeeId {
                    LabeledContent("Employee ID", value: empId)
                }
                LabeledContent("Role", value: employee.role?.capitalized ?? "N/A")
                LabeledContent("Status", value: (employee.isActive ?? false) ? "Active" : "Inactive")
            }
        }
    }
    
    @ViewBuilder
    private func employmentInformationSection(employee: Employee) -> some View {
        Section("Employment Information") {
            if isEditing {
                DatePicker("Hire Date", selection: Binding(
                    get: { hireDate ?? Date() },
                    set: { hireDate = $0 }
                ), displayedComponents: .date)
                DatePicker("Termination Date", selection: Binding(
                    get: { terminationDate ?? Date() },
                    set: { terminationDate = $0 }
                ), displayedComponents: .date)
                TextField("Hourly Rate", text: $hourlyRate)
                TextField("Salary", text: $salary)
                TextField("Pay Type", text: $payType)
                    .placeholder(when: payType.isEmpty) {
                        Text("hourly or salary")
                    }
            } else {
                if let hireDateStr = employee.hireDate {
                    LabeledContent("Hire Date", value: formatDate(hireDateStr))
                }
                if let termDateStr = employee.terminationDate {
                    LabeledContent("Termination Date", value: formatDate(termDateStr))
                }
                if let rate = employee.hourlyRate {
                    LabeledContent("Hourly Rate", value: String(format: "$%.2f", rate))
                }
                if let sal = employee.salary {
                    LabeledContent("Salary", value: String(format: "$%.2f", sal))
                }
                if let payType = employee.payType {
                    LabeledContent("Pay Type", value: payType.capitalized)
                }
            }
        }
    }
    
    @ViewBuilder
    private func addressSection(employee: Employee) -> some View {
        Section("Address") {
            if isEditing {
                TextField("Address Line 1", text: $addressLine1)
                TextField("Address Line 2", text: $addressLine2)
                TextField("City", text: $city)
                TextField("State", text: $state)
                TextField("Postal Code", text: $postalCode)
            } else {
                if let addr1 = employee.addressLine1 {
                    LabeledContent("Address", value: addr1)
                }
                if let addr2 = employee.addressLine2 {
                    LabeledContent("", value: addr2)
                }
                if let city = employee.city {
                    LabeledContent("City", value: city)
                }
                if let state = employee.state {
                    LabeledContent("State", value: state)
                }
                if let postal = employee.postalCode {
                    LabeledContent("Postal Code", value: postal)
                }
                if employee.addressLine1 == nil && employee.city == nil {
                    Text("No address on file")
                        .foregroundColor(.secondary)
                }
            }
        }
    }
    
    @ViewBuilder
    private func emergencyContactSection(employee: Employee) -> some View {
        Section("Emergency Contact") {
            if isEditing {
                TextField("Contact Name", text: $emergencyContactName)
                TextField("Contact Phone", text: $emergencyContactPhone)
            } else {
                if let contactName = employee.emergencyContactName {
                    LabeledContent("Name", value: contactName)
                }
                if let contactPhone = employee.emergencyContactPhone {
                    LabeledContent("Phone", value: contactPhone)
                }
                if employee.emergencyContactName == nil {
                    Text("No emergency contact on file")
                        .foregroundColor(.secondary)
                }
            }
        }
    }
    
    @ViewBuilder
    private func additionalInformationSection(employee: Employee) -> some View {
        Section("Additional Information") {
            if let apiKey = employee.apiKey {
                LabeledContent("API Key", value: apiKey.name ?? "N/A")
                if let lastUsed = apiKey.lastUsedAt {
                    LabeledContent("Last Used", value: formatDate(lastUsed))
                }
            }
            if let licenses = employee.licenses, !licenses.isEmpty {
                ForEach(licenses) { license in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(license.type ?? "License")
                            .font(.headline)
                        if let number = license.number {
                            Text("Number: \(number)")
                                .font(.caption)
                        }
                        if let expDate = license.expirationDate {
                            Text("Expires: \(formatDate(expDate))")
                                .font(.caption)
                        }
                    }
                }
            }
            if let timeCardsCount = employee.timeCardsCount {
                LabeledContent("Time Cards", value: "\(timeCardsCount)")
            }
            if let jobAssignmentsCount = employee.jobAssignmentsCount {
                LabeledContent("Job Assignments", value: "\(jobAssignmentsCount)")
            }
            if let lastLogin = employee.lastLoginAt {
                LabeledContent("Last Login", value: formatDate(lastLogin))
            }
            if let createdAt = employee.createdAt {
                LabeledContent("Created", value: formatDate(createdAt))
            }
        }
    }
    
    @ViewBuilder
    private func jobAssignmentsSection(employee: Employee) -> some View {
        if let assignments = employee.jobAssignments, !assignments.isEmpty {
            Section("Recent Job Assignments") {
                ForEach(assignments) { assignment in
                    VStack(alignment: .leading, spacing: 4) {
                        if let job = assignment.job {
                            Text("Job #\(job.jobNumber ?? "N/A")")
                                .font(.headline)
                            if let status = job.status {
                                Text("Status: \(status)")
                                    .font(.caption)
                            }
                            if let customer = job.customer {
                                Text("Customer: \(customer.name ?? "N/A")")
                                    .font(.caption)
                            }
                        }
                        if let assignedAt = assignment.assignedAt {
                            Text("Assigned: \(formatDate(assignedAt))")
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                    }
                }
            }
        }
    }
    
    @MainActor private func loadEmployeeDetails() async {
        isLoading = true
        errorMessage = nil
        do {
            let employeeDetails = try await APIService.shared.getEmployee(id: employee.id)
            await MainActor.run {
                self.fullEmployee = employeeDetails
                populateFields(from: employeeDetails)
                self.isLoading = false
            }
        } catch {
            await MainActor.run {
                self.errorMessage = error.localizedDescription
                self.isLoading = false
            }
        }
    }
    
    private func populateFields(from employee: Employee) {
        name = employee.name ?? ""
        email = employee.email ?? ""
        phone = employee.phone ?? ""
        employeeId = employee.employeeId ?? ""
        role = employee.role ?? "staff"
        isActive = employee.isActive ?? true
        
        if let hireDateStr = employee.hireDate {
            hireDate = parseDate(hireDateStr)
        }
        if let termDateStr = employee.terminationDate {
            terminationDate = parseDate(termDateStr)
        }
        
        hourlyRate = employee.hourlyRate != nil ? String(format: "%.2f", employee.hourlyRate!) : ""
        salary = employee.salary != nil ? String(format: "%.2f", employee.salary!) : ""
        payType = employee.payType ?? ""
        
        addressLine1 = employee.addressLine1 ?? ""
        addressLine2 = employee.addressLine2 ?? ""
        city = employee.city ?? ""
        state = employee.state ?? ""
        postalCode = employee.postalCode ?? ""
        
        emergencyContactName = employee.emergencyContactName ?? ""
        emergencyContactPhone = employee.emergencyContactPhone ?? ""
    }
    
    private func startEditing() {
        isEditing = true
    }
    
    private func cancelEditing() {
        if let fullEmployee = fullEmployee {
            populateFields(from: fullEmployee)
        }
        isEditing = false
        errorMessage = nil
    }
    
    private func saveEmployee() async {
        isSaving = true
        errorMessage = nil
        
        var updateData: [String: Any?] = [:]
        updateData["name"] = name.isEmpty ? nil : name
        updateData["email"] = email.isEmpty ? nil : email
        updateData["phone"] = phone.isEmpty ? nil : phone
        updateData["employeeId"] = employeeId.isEmpty ? nil : employeeId
        updateData["role"] = role
        updateData["isActive"] = isActive
        
        if let hireDate = hireDate {
            let formatter = ISO8601DateFormatter()
            updateData["hireDate"] = formatter.string(from: hireDate)
        }
        if let terminationDate = terminationDate {
            let formatter = ISO8601DateFormatter()
            updateData["terminationDate"] = formatter.string(from: terminationDate)
        }
        
        if let rate = Double(hourlyRate) {
            updateData["hourlyRate"] = rate
        } else if hourlyRate.isEmpty {
            updateData["hourlyRate"] = nil
        }
        
        if let sal = Double(salary) {
            updateData["salary"] = sal
        } else if salary.isEmpty {
            updateData["salary"] = nil
        }
        
        updateData["payType"] = payType.isEmpty ? nil : payType
        
        updateData["addressLine1"] = addressLine1.isEmpty ? nil : addressLine1
        updateData["addressLine2"] = addressLine2.isEmpty ? nil : addressLine2
        updateData["city"] = city.isEmpty ? nil : city
        updateData["state"] = state.isEmpty ? nil : state
        updateData["postalCode"] = postalCode.isEmpty ? nil : postalCode
        
        updateData["emergencyContactName"] = emergencyContactName.isEmpty ? nil : emergencyContactName
        updateData["emergencyContactPhone"] = emergencyContactPhone.isEmpty ? nil : emergencyContactPhone
        
        do {
            let updatedEmployee = try await APIService.shared.updateEmployee(id: employee.id, data: updateData)
            await MainActor.run {
                self.fullEmployee = updatedEmployee
                self.isEditing = false
                self.isSaving = false
                self.showSuccessAlert = true
            }
        } catch {
            await MainActor.run {
                self.errorMessage = error.localizedDescription
                self.isSaving = false
            }
        }
    }
    
    private func formatDate(_ dateString: String) -> String {
        // Try with fractional seconds first
        let formatter1 = ISO8601DateFormatter()
        formatter1.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = formatter1.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            displayFormatter.timeStyle = .short
            return displayFormatter.string(from: date)
        }
        
        // Try without fractional seconds
        let formatter2 = ISO8601DateFormatter()
        formatter2.formatOptions = [.withInternetDateTime]
        if let date = formatter2.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            displayFormatter.timeStyle = .short
            return displayFormatter.string(from: date)
        }
        
        return dateString
    }
    
    private func parseDate(_ dateString: String) -> Date? {
        // Try with fractional seconds first
        let formatter1 = ISO8601DateFormatter()
        formatter1.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = formatter1.date(from: dateString) {
            return date
        }
        
        // Try without fractional seconds
        let formatter2 = ISO8601DateFormatter()
        formatter2.formatOptions = [.withInternetDateTime]
        return formatter2.date(from: dateString)
    }
}

extension View {
    func placeholder<Content: View>(
        when shouldShow: Bool,
        alignment: Alignment = .leading,
        @ViewBuilder placeholder: () -> Content) -> some View {
        ZStack(alignment: alignment) {
            placeholder().opacity(shouldShow ? 1 : 0)
            self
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
        NavigationStack {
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

