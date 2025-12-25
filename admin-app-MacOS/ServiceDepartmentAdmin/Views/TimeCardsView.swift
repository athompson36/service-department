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
    @State private var errorMessage: String?
    @State private var selectedEmployeeId: String? = nil
    @State private var startDate = Calendar.current.date(byAdding: .day, value: -14, to: Date()) ?? Date()
    @State private var endDate = Date()
    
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
                Picker("Employee", selection: $selectedEmployeeId) {
                    Text("All Employees").tag(String?.none)
                    ForEach(employees) { employee in
                        Text(employee.name ?? "Unknown").tag(String?.some(employee.id))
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
            } else if let error = errorMessage {
                Text("Error: \(error)")
                    .foregroundColor(.red)
                    .padding()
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
    
    private func loadTimeCards() async {
        isLoading = true
        errorMessage = nil
        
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
            await MainActor.run {
                self.errorMessage = error.localizedDescription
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

struct TimeCardDetailView: View {
    let timeCard: TimeCard
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Time Card Details")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let date = timeCard.date {
                    Text("Date: \(date)")
                        .font(.body)
                }
                
                if let hours = timeCard.hours {
                    Text("Hours: \(String(format: "%.2f", hours))")
                        .font(.body)
                }
                
                if let status = timeCard.status {
                    Text("Status: \(status)")
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Time Card")
    }
}

#Preview {
    TimeCardsView()
}

