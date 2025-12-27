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
    @State private var error: ErrorState?
    @State private var showCreateModal = false
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    Text("AI Agents")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                    Spacer()
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "plus")
                    }
                }
                .padding()
                
                if isLoading {
                    ProgressView("Loading AI agents...")
                        .frame(maxWidth: .infinity)
                        .padding()
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadAgents()
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .padding()
                } else if agents.isEmpty {
                    EmptyStateView(
                        icon: "brain.head.profile",
                        title: "No AI Agents",
                        message: "No AI agents configured",
                        actionTitle: "Create AI Agent",
                        action: { showCreateModal = true }
                    )
                    .frame(maxWidth: .infinity)
                    .padding()
                } else {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 16) {
                        ForEach(agents) { agent in
                            NavigationLink(destination: AIAgentDetailView(agent: agent)) {
                                AIAgentCard(agent: agent)
                            }
                            .buttonStyle(.plain)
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
        .sheet(isPresented: $showCreateModal) {
            CreateAIAgentView(onAgentCreated: {
                Task {
                    await loadAgents()
                }
            })
        }
    }
    
    private func loadAgents() async {
        isLoading = true
        error = nil
        
        do {
            let agentsResult = try await APIService.shared.getAIAgents()
            await MainActor.run {
                self.agents = agentsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "AIAgentsView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
}

struct CreateAIAgentView: View {
    let onAgentCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var name: String = ""
    @State private var description: String = ""
    @State private var defaultModel: String = "gpt-4"
    @State private var enabled: Bool = true
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        NavigationStack {
            Form {
                TextField("Name", text: $name, prompt: Text("Required"))
                
                TextField("Description", text: $description, axis: .vertical)
                    .lineLimit(3...6)
                
                TextField("Default Model", text: $defaultModel, placeholder: "gpt-4")
                
                Toggle("Enabled", isOn: $enabled)
            }
            .navigationTitle("Create AI Agent")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveAIAgent()
                    })
                    .disabled(name.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating AI agent...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onAgentCreated()
                }
            } message: {
                Text("AI agent created successfully")
            }
        }
    }
    
    private func saveAIAgent() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating AI agent: \(name)", context: "CreateAIAgentView")
        
        do {
            var data: [String: Any?] = [
                "name": name,
                "enabled": enabled
            ]
            if !description.isEmpty { data["description"] = description }
            if !defaultModel.isEmpty { data["default_model"] = defaultModel }
            
            _ = try await APIService.shared.createAIAgent(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateAIAgentView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct AIAgentDetailView: View {
    let agent: AIAgent
    @State private var isLoading = false
    @State private var fullAgent: AIAgent?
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
                    if let fullAgent = fullAgent {
                        if isEditing {
                            EditAIAgentView(agent: fullAgent, onAgentUpdated: {
                                Task { await loadAgentDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullAgent.name ?? "AI Agent")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            
                            if let description = fullAgent.description {
                                Text(description)
                                    .font(.body)
                                    .padding(.top)
                            }
                            
                            if let model = fullAgent.defaultModel {
                                Text("Default Model: \(model)")
                                    .font(.body)
                            }
                            
                            if let status = fullAgent.status {
                                Text("Status: \(status)")
                                    .font(.body)
                            }
                            
                            HStack {
                                Text("Enabled:")
                                Text(fullAgent.enabled == true ? "Yes" : "No")
                                    .fontWeight(.semibold)
                                    .foregroundColor(fullAgent.enabled == true ? .green : .red)
                            }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading AI agent details...")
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
        .navigationTitle("AI Agent")
        .toolbar {
            if !isEditing, fullAgent != nil {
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
        .alert("Delete AI Agent", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteAIAgent()
                }
            }
        } message: {
            Text("Are you sure you want to delete this AI agent? This action cannot be undone.")
        }
        .task {
            await loadAgentDetails()
        }
    }
    
    private func loadAgentDetails() async {
        isLoading = true
        do {
            // Use existing agent data
            await MainActor.run {
                self.fullAgent = agent
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "AIAgentDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteAIAgent() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteAIAgent(id: agent.id)
            ErrorLoggingService.shared.logInfo("Deleted AI agent: \(agent.id)", context: "AIAgentDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "AIAgentDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
}

struct EditAIAgentView: View {
    let agent: AIAgent
    let onAgentUpdated: () -> Void
    let onCancel: () -> Void
    @State private var name: String = ""
    @State private var description: String = ""
    @State private var defaultModel: String = "gpt-4"
    @State private var enabled: Bool = true
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        Form {
            TextField("Name", text: $name, prompt: Text("Required"))
            
            TextField("Description", text: $description, axis: .vertical)
                .lineLimit(3...6)
            
            TextField("Default Model", text: $defaultModel, placeholder: "gpt-4")
            
            Toggle("Enabled", isOn: $enabled)
        }
        .navigationTitle("Edit AI Agent")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateAIAgent()
                })
                .disabled(name.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateAIAgent()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating AI agent...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onAgentUpdated()
            }
        } message: {
            Text("AI agent updated successfully")
        }
        .onAppear {
            populateFields()
        }
    }
    
    private func populateFields() {
        name = agent.name ?? ""
        description = agent.description ?? ""
        defaultModel = agent.defaultModel ?? "gpt-4"
        enabled = agent.enabled ?? false
    }
    
    private func updateAIAgent() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating AI agent: \(agent.id)", context: "EditAIAgentView")
        
        do {
            var data: [String: Any?] = [
                "name": name,
                "enabled": enabled
            ]
            if !description.isEmpty { data["description"] = description }
            if !defaultModel.isEmpty { data["default_model"] = defaultModel }
            
            _ = try await APIService.shared.updateAIAgent(id: agent.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditAIAgentView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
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

