//
//  TimeCardsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct TimeCardsView: View {
    @State private var timeCards: [TimeCard] = []
    @State private var employees: [Employee] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var selectedEmployeeId: String? = nil
    @State private var startDate = Calendar.current.date(byAdding: .day, value: -14, to: Date()) ?? Date()
    @State private var endDate = Date()
    @State private var showCreateModal = false
    
    var filteredTimeCards: [TimeCard] {
        if let employeeId = selectedEmployeeId {
            return timeCards.filter { $0.employeeId == employeeId }
        }
        return timeCards
    }
    
    var body: some View {
        VStack {
            // Filters
            VStack(alignment: .leading, spacing: 12) {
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
                
                HStack {
                    DatePicker("Start", selection: $startDate, displayedComponents: .date)
                    DatePicker("End", selection: $endDate, displayedComponents: .date)
                    Button("Load") {
                        Task {
                            await loadTimeCards()
                        }
                    }
                }
            }
            .padding()
            
            if isLoading {
                ProgressView("Loading time cards...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = error {
                ErrorView(error: error) {
                    Task {
                        await loadTimeCards()
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if filteredTimeCards.isEmpty {
                EmptyStateView(
                    icon: "clock",
                    title: "No Time Cards",
                    message: "No time cards found for the selected filters",
                    actionTitle: "Create Time Card",
                    action: { showCreateModal = true }
                )
            } else {
                List(filteredTimeCards) { timeCard in
                    NavigationLink(destination: TimeCardDetailView(timeCard: timeCard)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(formatDate(timeCard.date))
                                .font(.headline)
                            if let hours = timeCard.hours {
                                Text("\(String(format: "%.2f", hours)) hours")
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                            if let status = timeCard.status {
                                Text(status)
                                    .font(.caption)
                                    .foregroundColor(status == "approved" ? .green : .orange)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Time Cards")
        .task {
            await loadEmployees()
            await loadTimeCards()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateTimeCardView(onTimeCardCreated: {
                Task {
                    await loadTimeCards()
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
            ErrorLoggingService.shared.log(error, context: "TimeCardsView.loadEmployees")
        }
    }
    
    private func loadTimeCards() async {
        isLoading = true
        error = nil
        
        let dateFormatter = ISO8601DateFormatter()
        dateFormatter.formatOptions = [.withFullDate]
        
        do {
            let timeCardsResult: [TimeCard]
            if let employeeId = selectedEmployeeId {
                timeCardsResult = try await APIService.shared.getTimeCards(
                    employeeId: employeeId,
                    startDate: dateFormatter.string(from: startDate),
                    endDate: dateFormatter.string(from: endDate)
                )
            } else {
                timeCardsResult = try await APIService.shared.getAllTimeCards(
                    startDate: dateFormatter.string(from: startDate),
                    endDate: dateFormatter.string(from: endDate)
                )
            }
            
            await MainActor.run {
                self.timeCards = timeCardsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "TimeCardsView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown Date" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

struct CreateTimeCardView: View {
    let onTimeCardCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var employeeId: String = ""
    @State private var date = Date()
    @State private var hours: String = ""
    @State private var status: String = "pending"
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
                
                DatePicker("Date", selection: $date, displayedComponents: .date)
                
                ValidatedTextField("Hours", text: $hours, rules: [RequiredValidator(), NumberValidator(min: 0.01)], placeholder: "8.0")
                
                Picker("Status", selection: $status) {
                    Text("Pending").tag("pending")
                    Text("Approved").tag("approved")
                    Text("Rejected").tag("rejected")
                }
            }
            .navigationTitle("Create Time Card")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveTimeCard()
                    })
                    .disabled(employeeId.isEmpty || hours.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating time card...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onTimeCardCreated()
                }
            } message: {
                Text("Time card created successfully")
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
            ErrorLoggingService.shared.log(error, context: "CreateTimeCardView")
        }
    }
    
    private func saveTimeCard() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating time card for employee: \(employeeId)", context: "CreateTimeCardView")
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            var data: [String: Any?] = [
                "employee_id": employeeId,
                "date": formatter.string(from: date),
                "status": status
            ]
            if let hoursValue = Double(hours) {
                data["hours"] = hoursValue
            }
            
            _ = try await APIService.shared.createTimeCard(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateTimeCardView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct TimeCardDetailView: View {
    let timeCard: TimeCard
    @State private var isLoading = false
    @State private var fullTimeCard: TimeCard?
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
                    if let fullTimeCard = fullTimeCard {
                        if isEditing {
                            EditTimeCardView(timeCard: fullTimeCard, onTimeCardUpdated: {
                                Task { await loadTimeCardDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text("Time Card Details")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            
                            if let date = fullTimeCard.date {
                                Text("Date: \(formatDate(date))")
                                    .font(.body)
                            }
                            
                            if let hours = fullTimeCard.hours {
                                Text("Hours: \(String(format: "%.2f", hours))")
                                    .font(.body)
                            }
                            
                            if let status = fullTimeCard.status {
                                Text("Status: \(status)")
                                    .font(.body)
                            }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading time card details...")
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
        .navigationTitle("Time Card")
        .toolbar {
            if !isEditing, fullTimeCard != nil {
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
        .alert("Delete Time Card", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteTimeCard()
                }
            }
        } message: {
            Text("Are you sure you want to delete this time card? This action cannot be undone.")
        }
        .task {
            await loadTimeCardDetails()
        }
    }
    
    private func loadTimeCardDetails() async {
        isLoading = true
        do {
            // Since we don't have a getTimeCard(id:) method, use the existing data
            await MainActor.run {
                self.fullTimeCard = timeCard
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "TimeCardDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteTimeCard() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteTimeCard(id: timeCard.id)
            ErrorLoggingService.shared.logInfo("Deleted time card: \(timeCard.id)", context: "TimeCardDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "TimeCardDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown Date" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

struct EditTimeCardView: View {
    let timeCard: TimeCard
    let onTimeCardUpdated: () -> Void
    let onCancel: () -> Void
    @State private var employeeId: String = ""
    @State private var date = Date()
    @State private var hours: String = ""
    @State private var status: String = "pending"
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
            
            DatePicker("Date", selection: $date, displayedComponents: .date)
            
            ValidatedTextField("Hours", text: $hours, rules: [RequiredValidator(), NumberValidator(min: 0.01)], placeholder: "8.0")
            
            Picker("Status", selection: $status) {
                Text("Pending").tag("pending")
                Text("Approved").tag("approved")
                Text("Rejected").tag("rejected")
            }
        }
        .navigationTitle("Edit Time Card")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateTimeCard()
                })
                .disabled(employeeId.isEmpty || hours.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateTimeCard()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating time card...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onTimeCardUpdated()
            }
        } message: {
            Text("Time card updated successfully")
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
            ErrorLoggingService.shared.log(error, context: "EditTimeCardView")
        }
    }
    
    private func populateFields() {
        employeeId = timeCard.employeeId ?? ""
        if let dateString = timeCard.date {
            let formatter = ISO8601DateFormatter()
            if let dateValue = formatter.date(from: dateString) {
                date = dateValue
            }
        }
        if let hoursValue = timeCard.hours {
            hours = String(format: "%.2f", hoursValue)
        }
        status = timeCard.status ?? "pending"
    }
    
    private func updateTimeCard() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating time card: \(timeCard.id)", context: "EditTimeCardView")
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            var data: [String: Any?] = [
                "employee_id": employeeId,
                "date": formatter.string(from: date),
                "status": status
            ]
            if let hoursValue = Double(hours) {
                data["hours"] = hoursValue
            }
            
            _ = try await APIService.shared.updateTimeCard(id: timeCard.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditTimeCardView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

#Preview {
    TimeCardsView()
}

