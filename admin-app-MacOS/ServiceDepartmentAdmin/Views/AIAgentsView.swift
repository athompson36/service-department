//
//  AIAgentsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct AIAgentsView: View {
    @State private var agents: [AIAgent] = []
    @State private var isLoading = false
    @State private var errorMessage: String?
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("AI Agents")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                    .padding()
                
                if isLoading {
                    ProgressView("Loading AI agents...")
                        .frame(maxWidth: .infinity)
                        .padding()
                } else if let error = errorMessage {
                    Text("Error: \(error)")
                        .foregroundColor(.red)
                        .padding()
                } else {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 16) {
                        ForEach(agents) { agent in
                            AIAgentCard(agent: agent)
                        }
                    }
                    .padding()
                }
            }
        }
        .refreshable {
            await loadAgents()
        }
        .task {
            await loadAgents()
        }
    }
    
    private func loadAgents() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let agentsResult = try await APIService.shared.getAIAgents()
            await MainActor.run {
                self.agents = agentsResult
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

struct AIAgentCard: View {
    let agent: AIAgent
    
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Image(systemName: "brain.head.profile")
                    .font(.title2)
                    .foregroundColor(.blue)
                Spacer()
                if agent.enabled ?? false {
                    Text("Enabled")
                        .font(.caption)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color.green.opacity(0.2))
                        .cornerRadius(4)
                }
            }
            
            Text(agent.name ?? "Unknown Agent")
                .font(.headline)
            
            if let description = agent.description {
                Text(description)
                    .font(.caption)
                    .foregroundColor(.secondary)
                    .lineLimit(2)
            }
            
            if let model = agent.defaultModel {
                HStack {
                    Text("Model:")
                        .font(.caption)
                        .foregroundColor(.secondary)
                    Text(model)
                        .font(.caption)
                        .fontWeight(.medium)
                }
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(NSColor.controlBackgroundColor))
        .cornerRadius(8)
    }
}

#Preview {
    AIAgentsView()
}

