//
//  SchedulingView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct SchedulingView: View {
    @State private var schedules: [Schedule] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var selectedDate = Date()
    @State private var showCreateModal = false
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                HStack {
                    DatePicker("Date", selection: $selectedDate, displayedComponents: .date)
                    Spacer()
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "plus")
                    }
                }
                .padding()
                .onChange(of: selectedDate) {
                    Task {
                        await loadSchedules()
                    }
                }
                
                if isLoading {
                    ProgressView("Loading schedule...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadSchedules()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .padding()
                } else if schedules.isEmpty {
                    EmptyStateView(
                        icon: "calendar",
                        title: "No Schedules",
                        message: "No schedules found for the selected date",
                        actionTitle: "Create Schedule",
                        action: { showCreateModal = true }
                    )
                } else {
                    List(schedules) { schedule in
                        NavigationLink(destination: ScheduleDetailView(schedule: schedule)) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(schedule.jobTitle ?? "Scheduled Job")
                                    .font(.headline)
                                if let employeeName = schedule.employeeName {
                                    Text("Employee: \(employeeName)")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let time = schedule.scheduledTime {
                                    Text("Time: \(time)")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Schedule")
        .refreshable {
            await loadSchedules()
        }
        .task {
            await loadSchedules()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateScheduleView(onScheduleCreated: {
                Task {
                    await loadSchedules()
                }
            })
        }
    }
    
    private func loadSchedules() async {
        isLoading = true
        error = nil
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        let dateString = formatter.string(from: selectedDate)
        
        do {
            let schedulesResult = try await APIService.shared.getSchedules(date: dateString)
            await MainActor.run {
                self.schedules = schedulesResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "SchedulingView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
}

struct CreateScheduleView: View {
    let onScheduleCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var jobId: String = ""
    @State private var employeeId: String = ""
    @State private var scheduledDate = Date()
    @State private var scheduledTime = Date()
    @State private var status: String = "scheduled"
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    @State private var jobs: [Job] = []
    @State private var employees: [Employee] = []
    
    var body: some View {
        NavigationStack {
            Form {
                Picker("Job", selection: $jobId) {
                    Text("Select Job").tag("")
                    ForEach(jobs) { job in
                        Text(job.title ?? "Untitled Job").tag(job.id)
                    }
                }
                .disabled(jobs.isEmpty)
                
                Picker("Employee", selection: $employeeId) {
                    Text("Select Employee").tag("")
                    ForEach(employees) { employee in
                        Text(employee.name ?? "Unknown").tag(employee.id)
                    }
                }
                .disabled(employees.isEmpty)
                
                DatePicker("Date", selection: $scheduledDate, displayedComponents: .date)
                
                DatePicker("Time", selection: $scheduledTime, displayedComponents: .hourAndMinute)
                
                Picker("Status", selection: $status) {
                    Text("Scheduled").tag("scheduled")
                    Text("In Progress").tag("in_progress")
                    Text("Completed").tag("completed")
                    Text("Cancelled").tag("cancelled")
                }
            }
            .navigationTitle("Create Schedule")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveSchedule()
                    })
                    .disabled(jobId.isEmpty || employeeId.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating schedule...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onScheduleCreated()
                }
            } message: {
                Text("Schedule created successfully")
            }
            .task {
                await loadJobs()
                await loadEmployees()
            }
        }
    }
    
    private func loadJobs() async {
        do {
            let jobsResult = try await APIService.shared.getJobs()
            await MainActor.run {
                self.jobs = jobsResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CreateScheduleView")
        }
    }
    
    private func loadEmployees() async {
        do {
            let employeesResult = try await APIService.shared.getEmployees()
            await MainActor.run {
                self.employees = employeesResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CreateScheduleView")
        }
    }
    
    private func saveSchedule() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating schedule for job: \(jobId)", context: "CreateScheduleView")
        
        let dateFormatter = ISO8601DateFormatter()
        dateFormatter.formatOptions = [.withFullDate]
        
        let timeFormatter = DateFormatter()
        timeFormatter.dateFormat = "HH:mm"
        
        // Combine date and time
        let calendar = Calendar.current
        let dateComponents = calendar.dateComponents([.year, .month, .day], from: scheduledDate)
        let timeComponents = calendar.dateComponents([.hour, .minute], from: scheduledTime)
        var combinedComponents = DateComponents()
        combinedComponents.year = dateComponents.year
        combinedComponents.month = dateComponents.month
        combinedComponents.day = dateComponents.day
        combinedComponents.hour = timeComponents.hour
        combinedComponents.minute = timeComponents.minute
        
        let combinedDate = calendar.date(from: combinedComponents) ?? scheduledDate
        let isoFormatter = ISO8601DateFormatter()
        isoFormatter.formatOptions = [.withInternetDateTime]
        let scheduledDateTime = isoFormatter.string(from: combinedDate)
        
        do {
            let data: [String: Any?] = [
                "job_id": jobId,
                "employee_id": employeeId,
                "scheduled_time": scheduledDateTime,
                "status": status
            ]
            
            _ = try await APIService.shared.createSchedule(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateScheduleView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct ScheduleDetailView: View {
    let schedule: Schedule
    @State private var isLoading = false
    @State private var fullSchedule: Schedule?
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
                    if let fullSchedule = fullSchedule {
                        if isEditing {
                            EditScheduleView(schedule: fullSchedule, onScheduleUpdated: {
                                Task { await loadScheduleDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullSchedule.jobTitle ?? "Schedule Details")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            if let employeeName = fullSchedule.employeeName { Text("Employee: \(employeeName)") }
                            if let time = fullSchedule.scheduledTime { Text("Time: \(time)") }
                            if let status = fullSchedule.status { Text("Status: \(status)") }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading schedule details...")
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
        .navigationTitle("Schedule")
        .toolbar {
            if !isEditing, fullSchedule != nil {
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
        .alert("Delete Schedule", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteSchedule()
                }
            }
        } message: {
            Text("Are you sure you want to delete this schedule? This action cannot be undone.")
        }
        .task {
            await loadScheduleDetails()
        }
    }
    
    private func loadScheduleDetails() async {
        isLoading = true
        do {
            // Use existing schedule data since we don't have a getSchedule(id:) method
            await MainActor.run {
                self.fullSchedule = schedule
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "ScheduleDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteSchedule() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteSchedule(id: schedule.id)
            ErrorLoggingService.shared.logInfo("Deleted schedule: \(schedule.id)", context: "ScheduleDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "ScheduleDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
}

struct EditScheduleView: View {
    let schedule: Schedule
    let onScheduleUpdated: () -> Void
    let onCancel: () -> Void
    @State private var jobId: String = ""
    @State private var employeeId: String = ""
    @State private var scheduledDate = Date()
    @State private var scheduledTime = Date()
    @State private var status: String = "scheduled"
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    @State private var jobs: [Job] = []
    @State private var employees: [Employee] = []
    
    var body: some View {
        Form {
            Picker("Job", selection: $jobId) {
                Text("Select Job").tag("")
                ForEach(jobs) { job in
                    Text(job.title ?? "Untitled Job").tag(job.id)
                }
            }
            .disabled(jobs.isEmpty)
            
            Picker("Employee", selection: $employeeId) {
                Text("Select Employee").tag("")
                ForEach(employees) { employee in
                    Text(employee.name ?? "Unknown").tag(employee.id)
                }
            }
            .disabled(employees.isEmpty)
            
            DatePicker("Date", selection: $scheduledDate, displayedComponents: .date)
            
            DatePicker("Time", selection: $scheduledTime, displayedComponents: .hourAndMinute)
            
            Picker("Status", selection: $status) {
                Text("Scheduled").tag("scheduled")
                Text("In Progress").tag("in_progress")
                Text("Completed").tag("completed")
                Text("Cancelled").tag("cancelled")
            }
        }
        .navigationTitle("Edit Schedule")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateSchedule()
                })
                .disabled(jobId.isEmpty || employeeId.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateSchedule()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating schedule...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onScheduleUpdated()
            }
        } message: {
            Text("Schedule updated successfully")
        }
        .task {
            await loadJobs()
            await loadEmployees()
            populateFields()
        }
    }
    
    private func loadJobs() async {
        do {
            let jobsResult = try await APIService.shared.getJobs()
            await MainActor.run {
                self.jobs = jobsResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "EditScheduleView")
        }
    }
    
    private func loadEmployees() async {
        do {
            let employeesResult = try await APIService.shared.getEmployees()
            await MainActor.run {
                self.employees = employeesResult
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "EditScheduleView")
        }
    }
    
    private func populateFields() {
        // Note: Schedule model doesn't have jobId or employeeId directly
        // We'll need to parse from the existing data or leave empty
        status = schedule.status ?? "scheduled"
        
        // Try to parse scheduled time
        if let timeString = schedule.scheduledTime {
            let isoFormatter = ISO8601DateFormatter()
            isoFormatter.formatOptions = [.withInternetDateTime]
            if let dateValue = isoFormatter.date(from: timeString) {
                scheduledDate = dateValue
                scheduledTime = dateValue
            }
        }
    }
    
    private func updateSchedule() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating schedule: \(schedule.id)", context: "EditScheduleView")
        
        let calendar = Calendar.current
        let dateComponents = calendar.dateComponents([.year, .month, .day], from: scheduledDate)
        let timeComponents = calendar.dateComponents([.hour, .minute], from: scheduledTime)
        var combinedComponents = DateComponents()
        combinedComponents.year = dateComponents.year
        combinedComponents.month = dateComponents.month
        combinedComponents.day = dateComponents.day
        combinedComponents.hour = timeComponents.hour
        combinedComponents.minute = timeComponents.minute
        
        let combinedDate = calendar.date(from: combinedComponents) ?? scheduledDate
        let isoFormatter = ISO8601DateFormatter()
        isoFormatter.formatOptions = [.withInternetDateTime]
        let scheduledDateTime = isoFormatter.string(from: combinedDate)
        
        do {
            var data: [String: Any?] = [
                "scheduled_time": scheduledDateTime,
                "status": status
            ]
            if !jobId.isEmpty { data["job_id"] = jobId }
            if !employeeId.isEmpty { data["employee_id"] = employeeId }
            
            _ = try await APIService.shared.updateSchedule(id: schedule.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditScheduleView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

#Preview {
    SchedulingView()
}

