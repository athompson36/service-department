//
//  HealthView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct HealthView: View {
    @State private var health: SystemHealth?
    @State private var endpoints: [EndpointHealth] = []
    @State private var isLoading = true
    @State private var error: ErrorState?
    @State private var autoRefresh = true
    @State private var refreshTask: Task<Void, Never>?
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    HStack {
                        Text("Health Monitor")
                            .font(.largeTitle)
                            .fontWeight(.bold)
                        Spacer()
                        if autoRefresh {
                            HStack {
                                Circle().fill(Color.green).frame(width: 8, height: 8)
                                Text("Live").font(.caption).foregroundColor(.secondary)
                            }
                        }
                        Button("Reset Metrics") { resetMetrics() }
                            .buttonStyle(.bordered)
                    }
                    .padding()
                    if isLoading {
                        ProgressView("Loading health data...")
                            .frame(maxWidth: .infinity)
                            .padding()
                    } else if let error = error {
                        ErrorView(error: error) {
                            Task {
                                await loadHealthData()
                            }
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                    } else if let health = health {
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 16) {
                            HealthCard(title: "System Status", status: health.overall ?? "Unknown", value: formatUptime(health.uptime))
                            HealthCard(title: "Database", status: health.database?.status ?? "Unknown", value: "\(Int(health.database?.responseTime ?? 0))ms")
                            HealthCard(title: "Memory", status: health.memory != nil ? "OK" : "Unknown", value: formatMemory(health.memory))
                        }
                        .padding(.horizontal)
                        if !endpoints.isEmpty {
                            VStack(alignment: .leading, spacing: 12) {
                                Text("API Endpoints").font(.headline).padding(.horizontal)
                                ForEach(endpoints.prefix(10)) { endpoint in
                                    EndpointRow(endpoint: endpoint)
                                        .padding(.horizontal)
                                }
                            }
                            .padding(.vertical)
                        }
                    }
                }
                .padding(.vertical)
            }
            .scrollIndicators(.hidden)
        }
        .refreshable {
            await loadHealthData()
        }
        .task {
            await loadHealthData()
            if autoRefresh {
                await startAutoRefresh()
            }
        }
        .onDisappear {
            // Cancel refresh task when view disappears
            refreshTask?.cancel()
            autoRefresh = false
        }
    }
    
    private func loadHealthData() async {
        // Don't show loading spinner if we're just refreshing
        let isInitialLoad = isLoading
        
        if isInitialLoad {
            await MainActor.run {
                isLoading = true
                error = nil
            }
        }
        
        do {
            // Load both endpoints sequentially to avoid too many concurrent requests
            let healthResult = try await APIService.shared.getSystemHealth()
            let endpointsResult = try await APIService.shared.getEndpointHealth()
            
            await MainActor.run {
                self.health = healthResult
                self.endpoints = endpointsResult
                self.isLoading = false
                self.error = nil
            }
        } catch {
            // Only show error if it's not a cancellation
            if let urlError = error as? URLError, urlError.code == .cancelled {
                // Silently ignore cancelled requests
                return
            }
            
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "HealthView")
            
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
    
    private func startAutoRefresh() async {
        // Cancel any existing refresh task
        refreshTask?.cancel()
        
        // Create new refresh task
        refreshTask = Task {
            while !Task.isCancelled && autoRefresh {
                // Wait 30 seconds between refreshes (less aggressive)
                try? await Task.sleep(nanoseconds: 30_000_000_000)
                
                // Check if task was cancelled
                if Task.isCancelled {
                    break
                }
                
                await loadHealthData()
            }
        }
    }
    
    private func resetMetrics() {
        Task {
            do {
                try await APIService.shared.resetHealthMetrics()
                ErrorLoggingService.shared.logInfo("Health metrics reset", context: "HealthView")
                await loadHealthData()
            } catch {
                let errorState = ErrorHandler.handle(error)
                ErrorLoggingService.shared.log(error, context: "HealthView.resetMetrics")
                await MainActor.run {
                    self.error = errorState
                }
            }
        }
    }
    
    private func formatUptime(_ milliseconds: Double?) -> String {
        guard let ms = milliseconds else { return "N/A" }
        let hours = ms / 3600000
        return String(format: "%.2f hours", hours)
    }
    
    private func formatMemory(_ memory: MemoryHealth?) -> String {
        guard let mem = memory else { return "N/A" }
        let usedMB = Int((mem.used ?? 0) / 1024 / 1024)
        let totalMB = Int((mem.total ?? 0) / 1024 / 1024)
        let percentage = mem.percentage ?? 0
        return "\(usedMB)MB / \(totalMB)MB (\(String(format: "%.1f", percentage))%)"
    }
}

struct HealthCard: View {
    let title: String
    let status: String
    let value: String
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var statusColor: Color {
        switch status.lowercased() {
        case "healthy", "ok", "up": return .green
        case "degraded", "warning": return .orange
        case "down", "error": return .red
        default: return .gray
        }
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.headline)
            HStack {
                Circle()
                    .fill(statusColor)
                    .frame(width: 12, height: 12)
                Text(status.capitalized)
                    .font(.subheadline)
                    .foregroundColor(statusColor)
            }
            Text(value)
                .font(.caption)
                .foregroundColor(.secondary)
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(theme.surface(for: scheme))
        .cornerRadius(8)
    }
}

struct EndpointRow: View {
    let endpoint: EndpointHealth
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text("\(endpoint.method ?? "GET") \(endpoint.path ?? "")")
                    .font(.headline)
                if let status = endpoint.status {
                    Text(status)
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
            }
            Spacer()
            if let responseTime = endpoint.avgResponseTime {
                Text("\(Int(responseTime))ms")
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
        }
        .padding()
        .background(theme.surface(for: scheme))
        .cornerRadius(8)
    }
}

#Preview {
    HealthView()
}

