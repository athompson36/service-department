//
//  WatchHomeView.swift
//  ServiceDepartmentMobile Watch App
//
//  Created on 2025-01-20.
//

import SwiftUI

struct WatchHomeView: View {
    @State private var jobsCount: Int = 0
    @State private var isLoading = true
    
    var body: some View {
        ScrollView {
            VStack(spacing: 10) {
                if isLoading {
                    ProgressView()
                } else {
                    Text("Jobs")
                        .font(.caption)
                        .foregroundColor(.secondary)
                    Text("\(jobsCount)")
                        .font(.title)
                        .fontWeight(.bold)
                }
            }
            .padding()
        }
        .navigationTitle("Service Dept")
        .task {
            await loadData()
        }
    }
    
    private func loadData() async {
        isLoading = true
        defer { isLoading = false }
        
        // Load jobs count
        do {
            let jobs: PaginatedResponse<Job> = try await APIService.shared.getJobs()
            jobsCount = jobs.data.count
        } catch {
            print("Error loading data: \(error)")
        }
    }
}


