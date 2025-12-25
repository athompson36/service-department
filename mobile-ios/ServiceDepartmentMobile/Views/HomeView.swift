//
//  HomeView.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

struct HomeView: View {
    @State private var isLoading = true
    @State private var errorMessage: String?
    
    var body: some View {
        NavigationView {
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
                        Text("Error: \(error)")
                            .foregroundColor(.red)
                            .padding()
                    } else {
                        // Dashboard content will go here
                        Text("Welcome to Service Department")
                            .padding()
                    }
                }
            }
            .navigationTitle("Home")
            .task {
                await loadDashboard()
            }
        }
    }
    
    private func loadDashboard() async {
        isLoading = true
        // Load dashboard data
        isLoading = false
    }
}

#Preview {
    HomeView()
}


