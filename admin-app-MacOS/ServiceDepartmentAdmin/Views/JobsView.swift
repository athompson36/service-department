//
//  JobsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct JobsView: View {
    @State private var jobs: [Job] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
    var filteredJobs: [Job] {
        if searchText.isEmpty {
            return jobs
        }
        return jobs.filter { job in
            (job.title?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (job.status?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        VStack {
            // Search bar
            HStack {
                TextField("Search jobs...", text: $searchText)
                    .textFieldStyle(.roundedBorder)
                Button(action: { showCreateModal = true }) {
                    Image(systemName: "plus")
                }
            }
            .padding()
            
            if isLoading {
                ProgressView("Loading jobs...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                VStack {
                    Text("Error: \(error)")
                        .foregroundColor(.red)
                    Button("Retry") {
                        Task {
                            await loadJobs()
                        }
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                List(filteredJobs) { job in
                    NavigationLink(destination: JobDetailView(job: job)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(job.title ?? "Untitled Job")
                                .font(.headline)
                            if let status = job.status {
                                Text(status)
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Jobs")
        .refreshable {
            await loadJobs()
        }
        .task {
            await loadJobs()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateJobView(onJobCreated: {
                Task {
                    await loadJobs()
                }
            })
        }
    }
    
    private func loadJobs() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let jobsResult = try await APIService.shared.getJobs()
            await MainActor.run {
                self.jobs = jobsResult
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

struct JobDetailView: View {
    let job: Job
    @State private var isLoading = false
    @State private var fullJob: Job?
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let fullJob = fullJob {
                    Text(fullJob.title ?? "Job Details")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                    
                    if let status = fullJob.status {
                        Text("Status: \(status)")
                            .font(.headline)
                    }
                    
                    if let description = fullJob.description {
                        Text(description)
                            .font(.body)
                    }
                } else if isLoading {
                    ProgressView()
                } else {
                    Text("Loading job details...")
                }
            }
            .padding()
        }
        .navigationTitle("Job Details")
        .task {
            await loadJobDetails()
        }
    }
    
    private func loadJobDetails() async {
        isLoading = true
        do {
            let jobDetails = try await APIService.shared.getJob(id: job.id)
            await MainActor.run {
                self.fullJob = jobDetails
                self.isLoading = false
            }
        } catch {
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
}

struct CreateJobView: View {
    let onJobCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var title: String = ""
    @State private var description: String = ""
    @State private var status: String = "pending"
    @State private var isSaving = false
    
    var body: some View {
        NavigationView {
            Form {
                TextField("Title", text: $title)
                TextField("Description", text: $description, axis: .vertical)
                    .lineLimit(3...6)
                Picker("Status", selection: $status) {
                    Text("Pending").tag("pending")
                    Text("In Progress").tag("in_progress")
                    Text("Complete").tag("complete")
                }
            }
            .navigationTitle("Create Job")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            await saveJob()
                        }
                    }
                    .disabled(isSaving || title.isEmpty)
                }
            }
        }
    }
    
    private func saveJob() async {
        isSaving = true
        do {
            _ = try await APIService.shared.createJob(data: [
                "title": title,
                "description": description,
                "status": status
            ])
            await MainActor.run {
                dismiss()
                onJobCreated()
            }
        } catch {
            // Handle error
            isSaving = false
        }
    }
}

#Preview {
    JobsView()
}

