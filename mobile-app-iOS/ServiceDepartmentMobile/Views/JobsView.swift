//
//  JobsView.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

struct JobsView: View {
    @State private var jobs: [Job] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    
    var body: some View {
        NavigationView {
            Group {
                if isLoading && jobs.isEmpty {
                    ProgressView("Loading jobs...")
                } else if let error = errorMessage {
                    VStack {
                        Text("Error: \(error)")
                            .foregroundColor(.red)
                        Button("Retry") {
                            loadJobs()
                        }
                    }
                } else if jobs.isEmpty {
                    Text("No jobs found")
                        .foregroundColor(.secondary)
                } else {
                    List(jobs) { job in
                        NavigationLink(destination: JobDetailView(job: job)) {
                            JobRow(job: job)
                        }
                    }
                }
            }
            .navigationTitle("Jobs")
            .refreshable {
                await loadJobsAsync()
            }
            .task {
                await loadJobsAsync()
            }
        }
    }
    
    private func loadJobs() {
        Task {
            await loadJobsAsync()
        }
    }
    
    private func loadJobsAsync() async {
        isLoading = true
        errorMessage = nil
        
        defer { isLoading = false }
        
        do {
            let response: PaginatedResponse<Job> = try await APIService.shared.getJobs()
            jobs = response.data
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

struct JobRow: View {
    let job: Job
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(job.title ?? "Untitled Job")
                .font(.headline)
            if let customer = job.customerName {
                Text(customer)
                    .font(.subheadline)
                    .foregroundColor(.secondary)
            }
            if let status = job.status {
                Text(status)
                    .font(.caption)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(statusColor(for: status))
                    .foregroundColor(.white)
                    .cornerRadius(4)
            }
        }
        .padding(.vertical, 4)
    }
    
    private func statusColor(for status: String) -> Color {
        switch status.lowercased() {
        case "complete", "completed":
            return .green
        case "working", "in progress":
            return .blue
        case "lead", "pending":
            return .orange
        default:
            return .gray
        }
    }
}

struct JobDetailView: View {
    let job: Job
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(job.title ?? "Untitled Job")
                    .font(.title)
                
                if let description = job.description {
                    Text(description)
                        .font(.body)
                }
                
                if let status = job.status {
                    Text("Status: \(status)")
                        .font(.headline)
                }
                
                if let customer = job.customerName {
                    Text("Customer: \(customer)")
                        .font(.subheadline)
                }
            }
            .padding()
        }
        .navigationTitle("Job Details")
        .navigationBarTitleDisplayMode(.inline)
    }
}


