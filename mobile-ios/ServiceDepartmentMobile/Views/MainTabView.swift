//
//  MainTabView.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import SwiftUI

struct MainTabView: View {
    @EnvironmentObject var authManager: AuthenticationManager
    @State private var selectedTab: Tab = .home
    
    enum Tab: String, CaseIterable {
        case home = "Home"
        case jobs = "Jobs"
        case customers = "Customers"
    }
    
    var body: some View {
        TabView(selection: $selectedTab) {
            HomeView()
                .tabItem {
                    Label("Home", systemImage: "house.fill")
                }
                .tag(Tab.home)
            
            JobsView()
                .tabItem {
                    Label("Jobs", systemImage: "wrench.and.screwdriver.fill")
                }
                .tag(Tab.jobs)
            
            CustomersView()
                .tabItem {
                    Label("Customers", systemImage: "person.2.fill")
                }
                .tag(Tab.customers)
        }
    }
}

#Preview {
    MainTabView()
        .environmentObject(AuthenticationManager())
}


