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
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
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
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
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
                    if let fullJob = fullJob {
                        if isEditing {
                            EditJobView(job: fullJob, onJobUpdated: {
                                Task { await loadJobDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullJob.title ?? "Job Details")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            if let status = fullJob.status { Text("Status: \(status)").font(.headline) }
                            if let description = fullJob.description { Text(description) }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading job details...")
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
        .navigationTitle("Job Details")
        .toolbar {
            if !isEditing, fullJob != nil {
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
        .alert("Delete Job", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteJob()
                }
            }
        } message: {
            Text("Are you sure you want to delete this job? This action cannot be undone.")
        }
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
    
    private func deleteJob() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteJob(id: job.id)
            await MainActor.run {
                dismiss()
            }
        } catch {
            await MainActor.run {
                isDeleting = false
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
        NavigationStack {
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
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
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

struct EditJobView: View {
    let job: Job
    let onJobUpdated: () -> Void
    let onCancel: () -> Void
    @State private var title: String = ""
    @State private var description: String = ""
    @State private var status: String = "pending"
    @State private var isSaving = false
    
    var body: some View {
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
        .navigationTitle("Edit Job")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                Button("Save") {
                    Task {
                        await updateJob()
                    }
                }
                .disabled(isSaving || title.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .onAppear {
            title = job.title ?? ""
            description = job.description ?? ""
            status = job.status ?? "pending"
        }
    }
    
    private func updateJob() async {
        isSaving = true
        do {
            _ = try await APIService.shared.updateJob(id: job.id, data: [
                "title": title,
                "description": description,
                "status": status
            ])
            await MainActor.run {
                onJobUpdated()
            }
        } catch {
            isSaving = false
        }
    }
}

#Preview {
    JobsView()
}

