//
//  MainView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct MainView: View {
    @EnvironmentObject var authManager: AuthenticationManager
    @State private var selectedTab: Tab = .dashboard
    
    enum Tab: String, CaseIterable {
        case dashboard = "Dashboard"
        case health = "Health Monitor"
        case aiAgents = "AI Agents"
        case bookkeeping = "Bookkeeping"
        case tax = "Tax Management"
        case compliance = "Compliance"
        case legal = "Legal Aid"
        case sync = "Sync Management"
        case jobs = "Jobs"
        case customers = "Customers"
        case employees = "Employees"
        case materials = "Materials"
        case quotes = "Quotes"
        case timeCards = "Time Cards"
        case payroll = "Payroll"
        case bankAccounts = "Bank Accounts"
        case emails = "Emails"
        case scheduling = "Schedule"
        case invoices = "Invoices"
        case payments = "Payments"
        case reports = "Reports"
        case systemUtilities = "System Utilities"
        case settings = "Settings"
    }
    
    var body: some View {
        NavigationSplitView {
            List(Tab.allCases, id: \.self, selection: $selectedTab) { tab in
                NavigationLink(value: tab) {
                    Label(tab.rawValue, systemImage: iconForTab(tab))
                }
            }
            .navigationTitle("Service Department")
            .toolbar {
                ToolbarItem(placement: .automatic) {
                    Button("Logout") {
                        authManager.logout()
                    }
                }
            }
        } detail: {
            Group {
                switch selectedTab {
                case .dashboard:
                    DashboardView()
                case .health:
                    HealthView()
                case .aiAgents:
                    AIAgentsView()
                case .bookkeeping:
                    BookkeepingView()
                case .tax:
                    TaxView()
                case .compliance:
                    ComplianceView()
                case .legal:
                    LegalAidView()
                case .sync:
                    SyncManagementView()
                case .jobs:
                    JobsView()
                case .customers:
                    CustomersView()
                case .employees:
                    EmployeesView()
                case .materials:
                    MaterialsView()
                case .quotes:
                    QuotesView()
                case .timeCards:
                    TimeCardsView()
                case .payroll:
                    PayrollView()
                case .bankAccounts:
                    EmployeeBankAccountsView()
                case .emails:
                    EmailsView()
                case .scheduling:
                    SchedulingView()
                case .invoices:
                    InvoicesView()
                case .payments:
                    PaymentsView()
                case .reports:
                    ReportsView()
                case .systemUtilities:
                    SystemUtilitiesView()
                case .settings:
                    SettingsView()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
    
    private func iconForTab(_ tab: Tab) -> String {
        switch tab {
        case .dashboard: return "chart.bar.fill"
        case .health: return "heart.fill"
        case .aiAgents: return "brain.head.profile"
        case .bookkeeping: return "book.fill"
        case .tax: return "dollarsign.circle.fill"
        case .compliance: return "checkmark.shield.fill"
        case .legal: return "scale.3d"
        case .sync: return "arrow.clockwise"
        case .jobs: return "wrench.and.screwdriver.fill"
        case .customers: return "person.2.fill"
        case .employees: return "person.3.fill"
        case .materials: return "cube.box.fill"
        case .quotes: return "doc.text.fill"
        case .timeCards: return "clock.fill"
        case .payroll: return "dollarsign.square.fill"
        case .bankAccounts: return "building.columns.fill"
        case .emails: return "envelope.fill"
        case .scheduling: return "calendar"
        case .invoices: return "doc.text.magnifyingglass"
        case .payments: return "creditcard.fill"
        case .reports: return "chart.bar.doc.horizontal.fill"
        case .systemUtilities: return "wrench.and.screwdriver"
        case .settings: return "gearshape.fill"
        }
    }
}

#Preview {
    MainView()
        .environmentObject(AuthenticationManager())
}

