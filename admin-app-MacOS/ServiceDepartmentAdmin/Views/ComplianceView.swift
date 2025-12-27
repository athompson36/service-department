//
//  ComplianceView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct ComplianceView: View {
    @State private var complianceItems: [ComplianceItem] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var showCreateModal = false
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                if isLoading {
                    ProgressView("Loading compliance items...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadComplianceItems()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else if complianceItems.isEmpty {
                    EmptyStateView(
                        icon: "checkmark.shield",
                        title: "No Compliance Items",
                        message: "Compliance items will appear here when added to the system.",
                        actionTitle: "Add Compliance Item",
                        action: { showCreateModal = true }
                    )
                } else {
                    List(complianceItems) { item in
                        NavigationLink(destination: ComplianceItemDetailView(item: item)) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(item.entityName ?? item.identifier ?? "Compliance Item")
                                    .font(.headline)
                                if let identifier = item.identifier {
                                    Text(identifier)
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let type = item.type {
                                    Text(type)
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let expiresOn = item.expiresOn {
                                    Text("Expires: \(formatDate(expiresOn))")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Compliance")
        .refreshable {
            await loadComplianceItems()
        }
        .task {
            await loadComplianceItems()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateComplianceItemView(onItemCreated: {
                Task {
                    await loadComplianceItems()
                }
            })
        }
    }
    
    private func loadComplianceItems() async {
        isLoading = true
        error = nil
        
        do {
            let itemsResult = try await APIService.shared.getComplianceItems()
            ErrorLoggingService.shared.logInfo("Loaded \(itemsResult.count) compliance items", context: "ComplianceView")
            await MainActor.run {
                self.complianceItems = itemsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "ComplianceView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
    
    private func statusColor(_ status: String) -> Color {
        switch status.lowercased() {
        case "compliant", "complete": return .green
        case "warning", "expiring soon": return .orange
        case "non-compliant", "overdue": return .red
        case "pending", "in progress": return .orange
        default: return .gray
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

struct CreateComplianceItemView: View {
    let onItemCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var type: String = "license"
    @State private var entityName: String = ""
    @State private var identifier: String = ""
    @State private var expiresOn: Date = Calendar.current.date(byAdding: .year, value: 1, to: Date()) ?? Date()
    @State private var notes: String = ""
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        NavigationStack {
            Form {
                Picker("Type", selection: $type) {
                    Text("License").tag("license")
                    Text("Permit").tag("permit")
                    Text("Certification").tag("certification")
                    Text("Insurance").tag("insurance")
                    Text("Other").tag("other")
                }
                
                ValidatedTextField("Entity Name", text: $entityName, rules: [RequiredValidator()])
                
                TextField("Identifier", text: $identifier, placeholder: "License number, permit ID, etc.")
                
                DatePicker("Expires On", selection: $expiresOn, displayedComponents: .date)
                
                TextField("Notes", text: $notes, axis: .vertical)
                    .lineLimit(3...6)
            }
            .navigationTitle("Create Compliance Item")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveComplianceItem()
                    })
                    .disabled(entityName.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating compliance item...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onItemCreated()
                }
            } message: {
                Text("Compliance item created successfully")
            }
        }
    }
    
    private func saveComplianceItem() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating compliance item: \(entityName)", context: "CreateComplianceItemView")
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            var data: [String: Any?] = [
                "type": type,
                "entity_name": entityName,
                "expires_on": formatter.string(from: expiresOn)
            ]
            if !identifier.isEmpty { data["identifier"] = identifier }
            if !notes.isEmpty { data["notes"] = notes }
            
            _ = try await APIService.shared.createComplianceItem(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateComplianceItemView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct ComplianceItemDetailView: View {
    let item: ComplianceItem
    @State private var isLoading = false
    @State private var fullItem: ComplianceItem?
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
                    if let fullItem = fullItem {
                        if isEditing {
                            EditComplianceItemView(item: fullItem, onItemUpdated: {
                                Task { await loadItemDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullItem.entityName ?? fullItem.identifier ?? "Compliance Item")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            if let type = fullItem.type {
                                Text("Type: \(type)")
                                    .font(.headline)
                                    .foregroundColor(.secondary)
                            }
                            if let identifier = fullItem.identifier { Text("Identifier: \(identifier)") }
                            if let expiresOn = fullItem.expiresOn {
                                Text("Expires: \(formatDate(expiresOn))")
                            }
                            if let notes = fullItem.notes {
                                Text("Notes:").font(.headline).padding(.top)
                                Text(notes)
                            }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading compliance item details...")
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
        .navigationTitle("Compliance Item")
        .toolbar {
            if !isEditing, fullItem != nil {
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
        .alert("Delete Compliance Item", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteComplianceItem()
                }
            }
        } message: {
            Text("Are you sure you want to delete this compliance item? This action cannot be undone.")
        }
        .task {
            await loadItemDetails()
        }
    }
    
    private func loadItemDetails() async {
        isLoading = true
        do {
            // Use existing item data
            await MainActor.run {
                self.fullItem = item
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "ComplianceItemDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteComplianceItem() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteComplianceItem(id: item.id)
            ErrorLoggingService.shared.logInfo("Deleted compliance item: \(item.id)", context: "ComplianceItemDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "ComplianceItemDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

struct EditComplianceItemView: View {
    let item: ComplianceItem
    let onItemUpdated: () -> Void
    let onCancel: () -> Void
    @State private var type: String = "license"
    @State private var entityName: String = ""
    @State private var identifier: String = ""
    @State private var expiresOn: Date = Date()
    @State private var notes: String = ""
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        Form {
            Picker("Type", selection: $type) {
                Text("License").tag("license")
                Text("Permit").tag("permit")
                Text("Certification").tag("certification")
                Text("Insurance").tag("insurance")
                Text("Other").tag("other")
            }
            
            ValidatedTextField("Entity Name", text: $entityName, rules: [RequiredValidator()])
            
            TextField("Identifier", text: $identifier, placeholder: "License number, permit ID, etc.")
            
            DatePicker("Expires On", selection: $expiresOn, displayedComponents: .date)
            
            TextField("Notes", text: $notes, axis: .vertical)
                .lineLimit(3...6)
        }
        .navigationTitle("Edit Compliance Item")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateComplianceItem()
                })
                .disabled(entityName.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateComplianceItem()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating compliance item...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onItemUpdated()
            }
        } message: {
            Text("Compliance item updated successfully")
        }
        .onAppear {
            populateFields()
        }
    }
    
    private func populateFields() {
        type = item.type ?? "license"
        entityName = item.entityName ?? ""
        identifier = item.identifier ?? ""
        notes = item.notes ?? ""
        
        if let expiresOnString = item.expiresOn {
            let formatter = ISO8601DateFormatter()
            if let dateValue = formatter.date(from: expiresOnString) {
                expiresOn = dateValue
            }
        }
    }
    
    private func updateComplianceItem() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating compliance item: \(item.id)", context: "EditComplianceItemView")
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            var data: [String: Any?] = [
                "type": type,
                "entity_name": entityName,
                "expires_on": formatter.string(from: expiresOn)
            ]
            if !identifier.isEmpty { data["identifier"] = identifier }
            if !notes.isEmpty { data["notes"] = notes }
            
            _ = try await APIService.shared.updateComplianceItem(id: item.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditComplianceItemView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
    
    private func formatDate(_ dateString: String?) -> String {
        guard let dateString = dateString else { return "Unknown" }
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

#Preview {
    ComplianceView()
}

