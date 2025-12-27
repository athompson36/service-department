//
//  DashboardView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct DashboardView: View {
    @State private var isLoading = true
    @State private var error: ErrorState?
    @State private var healthData: HealthResponse?
    @State private var jobsCount: Int = 0
    @State private var customersCount: Int = 0
    @State private var employeesCount: Int = 0
    @State private var recentJobs: [Job] = []
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Text("Dashboard")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                        .padding(.horizontal)
                    if isLoading {
                        ProgressView("Loading...")
                            .frame(maxWidth: .infinity)
                            .padding()
                    } else if let error = error {
                        ErrorView(error: error) {
                            Task {
                                await loadDashboard()
                            }
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                    } else {
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 16) {
                            MetricCard(title: "Jobs", value: "\(jobsCount)", icon: "wrench.and.screwdriver.fill", color: .blue)
                            MetricCard(title: "Customers", value: "\(customersCount)", icon: "person.2.fill", color: .green)
                            MetricCard(title: "Employees", value: "\(employeesCount)", icon: "person.3.fill", color: .orange)
                            MetricCard(title: "System Status", value: healthData?.status ?? "Unknown", icon: "heart.fill", color: (healthData?.status == "ok" || healthData?.status == "healthy") ? .green : .red)
                        }
                        .padding(.horizontal)
                        if !recentJobs.isEmpty {
                            VStack(alignment: .leading, spacing: 12) {
                                Text("Recent Jobs")
                                    .font(.headline)
                                    .padding(.horizontal)
                                ForEach(recentJobs.prefix(5)) { job in
                                    JobRowView(job: job)
                                        .padding(.horizontal)
                                }
                            }
                        }
                    }
                }
                .padding(.vertical)
            }
            .scrollIndicators(.hidden)
        }
        .refreshable {
            await loadDashboard()
        }
        .task {
            await loadDashboard()
        }
    }
    
    private func loadDashboard() async {
        isLoading = true
        error = nil
        
        var healthResult: HealthResponse? = nil
        var jobsResult: [Job] = []
        var customersResult: [Customer] = []
        var employeesResult: [Employee] = []
        var firstError: Error?
        
        // Load each independently to handle errors gracefully
        do {
            healthResult = try await APIService.shared.getHealth()
            ErrorLoggingService.shared.logInfo("Health loaded successfully", context: "DashboardView")
        } catch {
            ErrorLoggingService.shared.log(error, context: "DashboardView.health")
            // Don't set error for health, it's optional
        }
        
        do {
            jobsResult = try await APIService.shared.getJobs()
            ErrorLoggingService.shared.logInfo("Jobs loaded: \(jobsResult.count)", context: "DashboardView")
        } catch {
            ErrorLoggingService.shared.log(error, context: "DashboardView.jobs")
            if firstError == nil {
                firstError = error
            }
        }
        
        do {
            customersResult = try await APIService.shared.getCustomers()
            ErrorLoggingService.shared.logInfo("Customers loaded: \(customersResult.count)", context: "DashboardView")
        } catch {
            ErrorLoggingService.shared.log(error, context: "DashboardView.customers")
            if firstError == nil {
                firstError = error
            }
        }
        
        do {
            employeesResult = try await APIService.shared.getEmployees()
            ErrorLoggingService.shared.logInfo("Employees loaded: \(employeesResult.count)", context: "DashboardView")
        } catch {
            ErrorLoggingService.shared.log(error, context: "DashboardView.employees")
            if firstError == nil {
                firstError = error
            }
        }
        
        await MainActor.run {
            self.healthData = healthResult
            self.jobsCount = jobsResult.count
            self.customersCount = customersResult.count
            self.employeesCount = employeesResult.count
            self.recentJobs = Array(jobsResult.prefix(10))
            
            // Only show error if all critical data failed to load
            if let firstError = firstError, jobsResult.isEmpty && customersResult.isEmpty && employeesResult.isEmpty {
                self.error = ErrorHandler.handle(firstError)
            }
            
            self.isLoading = false
        }
    }
}

struct MetricCard: View {
    let title: String
    let value: String
    let icon: String
    let color: Color
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: icon)
                    .foregroundColor(color)
                Spacer()
            }
            Text(value)
                .font(.title2)
                .fontWeight(.bold)
            Text(title)
                .font(.caption)
                .foregroundColor(.secondary)
        }
        .padding()
        .background(theme.surface(for: scheme))
        .cornerRadius(8)
    }
}

struct JobRowView: View {
    let job: Job
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text(job.title ?? "Untitled Job")
                    .font(.headline)
                if let status = job.status {
                    Text(status)
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
            }
            Spacer()
        }
        .padding()
        .background(theme.surface(for: scheme))
        .cornerRadius(8)
    }
}

#Preview {
    DashboardView()
}

