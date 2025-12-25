//
//  JobDetailView.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

struct JobDetailView: View {
    let job: Job
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(job.title ?? "Job Details")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let status = job.status {
                    Text("Status: \(status)")
                        .font(.headline)
                }
                
                if let description = job.description {
                    Text(description)
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Job Details")
        .navigationBarTitleDisplayMode(.inline)
    }
}

#Preview {
    NavigationView {
        JobDetailView(job: Job(id: "1", title: "Sample Job", status: "Active"))
    }
}


