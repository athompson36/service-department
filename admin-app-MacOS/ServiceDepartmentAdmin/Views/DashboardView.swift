//
//  DashboardView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct DashboardView: View {
    @State private var isLoading = true
    @State private var errorMessage: String?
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
                    } else if let error = errorMessage {
                        VStack(spacing: 16) {
                            Image(systemName: "exclamationmark.triangle")
                                .font(.largeTitle)
                                .foregroundColor(.orange)
                            Text("Unable to Load Dashboard")
                                .font(.headline)
                            Text(error)
                                .font(.body)
                                .foregroundColor(.secondary)
                                .multilineTextAlignment(.center)
                                .padding(.horizontal)
                            Button("Retry") { Task { await loadDashboard() } }
                                .buttonStyle(.borderedProminent)
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(theme.surface(for: scheme))
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .shadow(color: .black.opacity(0.06), radius: 8, y: 4)
                        .padding(.horizontal)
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
        errorMessage = nil
        
        var healthResult: HealthResponse? = nil
        var jobsResult: [Job] = []
        var customersResult: [Customer] = []
        var employeesResult: [Employee] = []
        
         // Load each independently to handle errors gracefully
         do {
             healthResult = try await APIService.shared.getHealth()
             print("✅ Health loaded successfully")
         } catch let error {
             print("❌ Error loading health: \(error.localizedDescription)")
             if let apiError = error as? APIError {
                 print("   API Error details: \(apiError)")
             }
             // Don't set error message for health, it's optional
         }
         
            do {
                jobsResult = try await APIService.shared.getJobs()
                print("✅ Jobs loaded successfully: \(jobsResult.count) jobs")
            } catch let error as APIError {
                print("❌ Error loading jobs: \(error.friendlyMessage)")
                await MainActor.run {
                    if self.errorMessage == nil {
                        self.errorMessage = error.friendlyMessage
                    }
                }
            } catch let error {
                print("❌ Error loading jobs: \(error.localizedDescription)")
                await MainActor.run {
                    if self.errorMessage == nil {
                        self.errorMessage = "Failed to load jobs: \(error.localizedDescription)"
                    }
                }
            }
            
            do {
                customersResult = try await APIService.shared.getCustomers()
                print("✅ Customers loaded successfully: \(customersResult.count) customers")
            } catch let error as APIError {
                print("❌ Error loading customers: \(error.friendlyMessage)")
                await MainActor.run {
                    if self.errorMessage == nil {
                        self.errorMessage = error.friendlyMessage
                    }
                }
            } catch let error {
                print("❌ Error loading customers: \(error.localizedDescription)")
                await MainActor.run {
                    if self.errorMessage == nil {
                        self.errorMessage = "Failed to load customers: \(error.localizedDescription)"
                    }
                }
            }
            
            do {
                employeesResult = try await APIService.shared.getEmployees()
                print("✅ Employees loaded successfully: \(employeesResult.count) employees")
            } catch let error as APIError {
                print("❌ Error loading employees: \(error.friendlyMessage)")
                if error.isServerError {
                    print("   This is a server error (5xx). The database may need to be synced.")
                }
                await MainActor.run {
                    if self.errorMessage == nil {
                        self.errorMessage = error.friendlyMessage
                    }
                }
            } catch let error {
                print("❌ Error loading employees: \(error.localizedDescription)")
                await MainActor.run {
                    if self.errorMessage == nil {
                        self.errorMessage = "Failed to load employees: \(error.localizedDescription)"
                    }
                }
            }
        
        await MainActor.run {
            self.healthData = healthResult
            self.jobsCount = jobsResult.count
            self.customersCount = customersResult.count
            self.employeesCount = employeesResult.count
            self.recentJobs = Array(jobsResult.prefix(10))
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

