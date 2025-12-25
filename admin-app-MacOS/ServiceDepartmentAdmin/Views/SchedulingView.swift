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
    @State private var errorMessage: String?
    @State private var selectedDate = Date()
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                DatePicker("Date", selection: $selectedDate, displayedComponents: .date)
                    .padding()
                    .onChange(of: selectedDate) {
                        Task {
                            await loadSchedules()
                        }
                    }
                
                if isLoading {
                    ProgressView("Loading schedule...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    VStack(spacing: 0) {
                        if let error = errorMessage {
                            HStack(alignment: .top, spacing: 12) {
                                Image(systemName: "exclamationmark.triangle.fill")
                                    .foregroundStyle(.orange)
                                VStack(alignment: .leading, spacing: 4) {
                                    Text("Unable to Load Schedule")
                                        .font(.headline)
                                    Text(error)
                                        .font(.footnote)
                                        .foregroundColor(.secondary)
                                }
                                Spacer()
                                Button("Retry") {
                                    Task { await loadSchedules() }
                                }
                                .buttonStyle(.bordered)
                            }
                            .padding()
                            .background(.orange.opacity(0.1))
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                            .padding([.horizontal, .top])
                        }

                        if schedules.isEmpty {
                            VStack(spacing: 16) {
                                Image(systemName: "calendar")
                                    .font(.largeTitle)
                                    .foregroundColor(.secondary)
                                Text("No schedules for this date")
                                    .font(.headline)
                                    .foregroundColor(.secondary)
                                Button("Refresh") {
                                    Task { await loadSchedules() }
                                }
                                .buttonStyle(.bordered)
                            }
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                            .padding()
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
            }
        }
        .navigationTitle("Schedule")
        .refreshable {
            await loadSchedules()
        }
        .task {
            await loadSchedules()
        }
    }
    
    private func loadSchedules() async {
        isLoading = true
        errorMessage = nil
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        let dateString = formatter.string(from: selectedDate)
        
        do {
            let schedulesResult = try await APIService.shared.getSchedules(date: dateString)
            await MainActor.run {
                self.schedules = schedulesResult
                self.isLoading = false
            }
        } catch let error as APIError {
            await MainActor.run {
                self.errorMessage = error.friendlyMessage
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

struct ScheduleDetailView: View {
    let schedule: Schedule
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(schedule.jobTitle ?? "Schedule Details")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                    if let employeeName = schedule.employeeName { Text("Employee: \(employeeName)") }
                    if let time = schedule.scheduledTime { Text("Time: \(time)") }
                    if let status = schedule.status { Text("Status: \(status)") }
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
    SchedulingView()
}

