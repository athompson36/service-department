//
//  ReportsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct ReportsView: View {
    @State private var reportType: ReportType = .revenue
    @State private var startDate = Calendar.current.date(byAdding: .day, value: -30, to: Date()) ?? Date()
    @State private var endDate = Date()
    @State private var reportData: ReportData? = nil
    @State private var isLoading = false
    @State private var error: ErrorState?
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    enum ReportType: String, CaseIterable {
        case revenue = "Revenue"
        case expenses = "Expenses"
        case profitLoss = "Profit & Loss"
        case cashFlow = "Cash Flow"
        case tax = "Tax"
        case customers = "Customers"
        case jobs = "Jobs"
    }
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                Form {
                    Picker("Report Type", selection: $reportType) {
                        ForEach(ReportType.allCases, id: \.self) { type in
                            Text(type.rawValue).tag(type)
                        }
                    }
                    
                    DatePicker("Start Date", selection: $startDate, displayedComponents: .date)
                    DatePicker("End Date", selection: $endDate, displayedComponents: .date)
                    
                    Button("Generate Report") {
                        Task {
                            await generateReport()
                        }
                    }
                    .disabled(isLoading)
                }
                .padding()
                .formStyle(.grouped)
                .scrollContentBackground(.hidden)
                
                if isLoading {
                    ProgressView("Generating report...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await generateReport()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let data = reportData {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 16) {
                            Text("Report Results")
                                .font(.headline)
                                .padding()
                            
                            if let total = data.total {
                                Text("Total: $\(String(format: "%.2f", total))")
                                    .font(.title2)
                                    .fontWeight(.bold)
                                    .padding()
                            }
                            
                            if let summary = data.summary {
                                Text("Summary: \(summary)")
                                    .font(.body)
                                    .padding()
                            }
                        }
                        .background(theme.surface(for: scheme))
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .shadow(color: .black.opacity(0.06), radius: 8, y: 4)
                        .padding()
                    }
                }
            }
        }
        .navigationTitle("Reports")
    }
    
    private func generateReport() async {
        isLoading = true
        error = nil
        reportData = nil
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        ErrorLoggingService.shared.logInfo("Generating \(reportType.rawValue) report", context: "ReportsView")
        
        do {
            let data = try await APIService.shared.generateReport(
                type: reportType.rawValue,
                startDate: formatter.string(from: startDate),
                endDate: formatter.string(from: endDate)
            )
            
            await MainActor.run {
                self.reportData = data
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "ReportsView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
}

#Preview {
    ReportsView()
}

