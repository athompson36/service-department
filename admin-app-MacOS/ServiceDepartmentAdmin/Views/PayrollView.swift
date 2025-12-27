//
//  PayrollView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct PayrollView: View {
    @State private var payrollRuns: [PayrollRun] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var selectedRun: PayrollRun? = nil
    @State private var showCreateModal = false
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                HStack {
                    Button(action: { showCreateModal = true }) {
                        Label("Create Payroll Run", systemImage: "plus")
                    }
                    Spacer()
                }
                .padding()
                
                if isLoading {
                    ProgressView("Loading payroll runs...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadPayrollRuns()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if payrollRuns.isEmpty {
                    EmptyStateView(
                        icon: "dollarsign.circle",
                        title: "No Payroll Runs",
                        message: "Create your first payroll run to get started",
                        actionTitle: "Create Payroll Run",
                        action: { showCreateModal = true }
                    )
                } else {
                    List(payrollRuns) { run in
                        Button(action: {
                            selectedRun = run
                        }) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Pay Period: \(formatDateRange(run.periodStart, run.periodEnd))")
                                    .font(.headline)
                                if let payDate = run.payDate {
                                    Text("Pay Date: \(formatDate(payDate))")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let status = run.status {
                                    Text(status)
                                        .font(.caption)
                                        .foregroundColor(statusColor(status))
                                }
                                if let total = run.totalAmount {
                                    Text("Total: $\(String(format: "%.2f", total))")
                                        .font(.subheadline)
                                        .fontWeight(.semibold)
                                }
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
        .navigationTitle("Payroll")
        .refreshable {
            await loadPayrollRuns()
        }
        .task {
            await loadPayrollRuns()
        }
        .sheet(item: $selectedRun) { run in
            PayrollRunDetailView(run: run)
        }
        .sheet(isPresented: $showCreateModal) {
            CreatePayrollRunView(onRunCreated: {
                Task {
                    await loadPayrollRuns()
                }
            })
        }
    }
    
    private func loadPayrollRuns() async {
        isLoading = true
        error = nil
        
        do {
            let runsResult = try await APIService.shared.getPayrollRuns()
            await MainActor.run {
                self.payrollRuns = runsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "PayrollView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        return dateString
    }
    
    private func formatDateRange(_ start: String?, _ end: String?) -> String {
        let startStr = formatDate(start)
        let endStr = formatDate(end)
        return "\(startStr) - \(endStr)"
    }
    
    private func statusColor(_ status: String) -> Color {
        switch status.lowercased() {
        case "completed", "paid": return .green
        case "pending": return .orange
        case "cancelled": return .red
        default: return .gray
        }
    }
}

struct PayrollRunDetailView: View {
    let run: PayrollRun
    @Environment(\.dismiss) var dismiss
    @State private var entries: [PayrollEntry] = []
    @State private var isLoading = false
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme

    var body: some View {
        NavigationStack {
            ZStack {
                theme.background(for: scheme).ignoresSafeArea()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        Text("Payroll Run Details")
                            .font(.largeTitle)
                            .fontWeight(.bold)
                        
                        if let status = run.status {
                            Text("Status: \(status)")
                                .font(.headline)
                        }
                        
                        if let total = run.totalAmount {
                            Text("Total: $\(String(format: "%.2f", total))")
                                .font(.headline)
                        }
                        
                        if !entries.isEmpty {
                            Text("Entries")
                                .font(.headline)
                                .padding(.top)
                            
                            ForEach(entries) { entry in
                                PayrollEntryRow(entry: entry)
                            }
                        }
                    }
                    .padding()
                }
                .scrollIndicators(.hidden)
            }
            .navigationTitle("Payroll Run")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") {
                        dismiss()
                    }
                }
            }
            .task {
                await loadRunDetails()
            }
        }
    }
    
    private func loadRunDetails() async {
        isLoading = true
        do {
            let runDetails = try await APIService.shared.getPayrollRun(id: run.id)
            await MainActor.run {
                self.entries = runDetails.entries ?? []
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "PayrollRunDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
}

struct PayrollEntryRow: View {
    let entry: PayrollEntry
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme

    var body: some View {
        HStack {
            VStack(alignment: .leading) {
                Text(entry.employeeName ?? "Unknown Employee")
                    .font(.headline)
                if let gross = entry.grossPay {
                    Text("Gross: $\(String(format: "%.2f", gross))")
                        .font(.caption)
                }
            }
            Spacer()
            if let net = entry.netPay {
                Text("$\(String(format: "%.2f", net))")
                    .font(.headline)
            }
        }
        .padding()
        .background(theme.surface(for: scheme))
        .cornerRadius(8)
    }
}

struct CreatePayrollRunView: View {
    let onRunCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var periodStart = Calendar.current.date(byAdding: .day, value: -14, to: Date()) ?? Date()
    @State private var periodEnd = Date()
    @State private var payDate = Calendar.current.date(byAdding: .day, value: 7, to: Date()) ?? Date()
    @State private var isSaving = false
    
    var body: some View {
        NavigationStack {
            Form {
                DatePicker("Period Start", selection: $periodStart, displayedComponents: .date)
                DatePicker("Period End", selection: $periodEnd, displayedComponents: .date)
                DatePicker("Pay Date", selection: $payDate, displayedComponents: .date)
            }
            .navigationTitle("Create Payroll Run")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Create") {
                        Task {
                            await createRun()
                        }
                    }
                    .disabled(isSaving)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
        }
    }
    
    private func createRun() async {
        isSaving = true
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        ErrorLoggingService.shared.logInfo("Creating payroll run", context: "CreatePayrollRunView")
        
        do {
            _ = try await APIService.shared.createPayrollRun(data: [
                "period_start": formatter.string(from: periodStart),
                "period_end": formatter.string(from: periodEnd),
                "pay_date": formatter.string(from: payDate)
            ])
            await MainActor.run {
                isSaving = false
                dismiss()
                onRunCreated()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "CreatePayrollRunView")
            await MainActor.run {
                isSaving = false
            }
        }
    }
}

#Preview {
    PayrollView()
}

