//
//  TaxView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct TaxView: View {
    @State private var taxSummary: TaxSummary? = nil
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var year = Calendar.current.component(.year, from: Date())
    @State private var quarter: Int? = nil
    
    var body: some View {
        VStack {
            Form {
                Picker("Year", selection: $year) {
                    ForEach(2020...2030, id: \.self) { y in
                        Text("\(y)").tag(y)
                    }
                }
                .onChange(of: year) { _, _ in
                    Task {
                        await loadTaxSummary()
                    }
                }
                
                Picker("Quarter", selection: $quarter) {
                    Text("All").tag(Int?.none)
                    Text("Q1").tag(Int?.some(1))
                    Text("Q2").tag(Int?.some(2))
                    Text("Q3").tag(Int?.some(3))
                    Text("Q4").tag(Int?.some(4))
                }
                .onChange(of: quarter) { _, _ in
                    Task {
                        await loadTaxSummary()
                    }
                }
            }
            .padding()
            
            if isLoading {
                ProgressView("Loading tax summary...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = error {
                ErrorView(error: error) {
                    Task {
                        await loadTaxSummary()
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let summary = taxSummary {
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        Text("Tax Summary")
                            .font(.title)
                            .fontWeight(.bold)
                            .padding()
                        
                        if let totalTax = summary.totalTax {
                            Text("Total Tax: $\(String(format: "%.2f", totalTax))")
                                .font(.headline)
                                .padding()
                        }
                        
                        if let income = summary.totalIncome {
                            Text("Total Income: $\(String(format: "%.2f", income))")
                                .font(.body)
                                .padding()
                        }
                        
                        if let deductions = summary.totalDeductions {
                            Text("Total Deductions: $\(String(format: "%.2f", deductions))")
                                .font(.body)
                                .padding()
                        }
                    }
                }
            }
        }
        .navigationTitle("Tax Management")
        .task {
            await loadTaxSummary()
        }
    }
    
    private func loadTaxSummary() async {
        isLoading = true
        error = nil
        
        do {
            let summary = try await APIService.shared.getTaxSummary(year: year, quarter: quarter)
            await MainActor.run {
                self.taxSummary = summary
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "TaxView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
}

#Preview {
    TaxView()
}

