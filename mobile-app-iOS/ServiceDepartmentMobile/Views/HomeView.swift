//
//  HomeView.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

struct HomeView: View {
    @State private var jobsCount: Int = 0
    @State private var customersCount: Int = 0
    @State private var isLoading = true
    
    var body: some View {
        NavigationView {
            ScrollView {
                VStack(spacing: 20) {
                    if isLoading {
                        ProgressView("Loading...")
                            .padding()
                    } else {
                        // Stats Cards
                        HStack(spacing: 15) {
                            StatCard(title: "Jobs", value: "\(jobsCount)", icon: "briefcase.fill", color: .blue)
                            StatCard(title: "Customers", value: "\(customersCount)", icon: "person.2.fill", color: .green)
                        }
                        .padding(.horizontal)
                        
                        // Quick Actions
                        VStack(alignment: .leading, spacing: 10) {
                            Text("Quick Actions")
                                .font(.headline)
                                .padding(.horizontal)
                            
                            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 15) {
                                QuickActionButton(title: "New Job", icon: "plus.circle.fill", color: .blue) {
                                    // Navigate to create job
                                }
                                
                                QuickActionButton(title: "New Customer", icon: "person.badge.plus", color: .green) {
                                    // Navigate to create customer
                                }
                            }
                            .padding(.horizontal)
                        }
                    }
                }
                .padding(.vertical)
            }
            .navigationTitle("Home")
            .refreshable {
                await loadData()
            }
            .task {
                await loadData()
            }
        }
    }
    
    private func loadData() async {
        isLoading = true
        defer { isLoading = false }
        
        // Load counts
        do {
            let jobs: PaginatedResponse<Job> = try await APIService.shared.getJobs()
            jobsCount = jobs.data.count
            
            let customers: PaginatedResponse<Customer> = try await APIService.shared.getCustomers()
            customersCount = customers.data.count
        } catch {
            print("Error loading data: \(error)")
        }
    }
}

struct StatCard: View {
    let title: String
    let value: String
    let icon: String
    let color: Color
    
    var body: some View {
        VStack {
            Image(systemName: icon)
                .font(.system(size: 30))
                .foregroundColor(color)
            Text(value)
                .font(.title2)
                .fontWeight(.bold)
            Text(title)
                .font(.caption)
                .foregroundColor(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(10)
    }
}

struct QuickActionButton: View {
    let title: String
    let icon: String
    let color: Color
    let action: () -> Void
    
    var body: some View {
        Button(action: action) {
            VStack {
                Image(systemName: icon)
                    .font(.system(size: 24))
                    .foregroundColor(color)
                Text(title)
                    .font(.caption)
            }
            .frame(maxWidth: .infinity)
            .padding()
            .background(Color(.systemGray6))
            .cornerRadius(10)
        }
    }
}


