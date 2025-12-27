//
//  LegalAidView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct LegalAidView: View {
    @State private var legalDocuments: [LegalDocument] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
    var filteredDocuments: [LegalDocument] {
        if searchText.isEmpty {
            return legalDocuments
        }
        return legalDocuments.filter { doc in
            (doc.title?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (doc.type?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        VStack {
            HStack {
                TextField("Search documents...", text: $searchText)
                    .textFieldStyle(.roundedBorder)
                Button(action: { showCreateModal = true }) {
                    Image(systemName: "plus")
                }
            }
            .padding()
            
            if isLoading {
                ProgressView("Loading documents...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = error {
                ErrorView(error: error) {
                    Task {
                        await loadDocuments()
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if filteredDocuments.isEmpty {
                EmptyStateView(
                    icon: "doc.text",
                    title: "No Documents",
                    message: searchText.isEmpty
                        ? "No legal documents found"
                        : "No documents found matching '\(searchText)'",
                    actionTitle: searchText.isEmpty ? "Create Document" : nil,
                    action: searchText.isEmpty ? { showCreateModal = true } : nil
                )
            } else {
                List(filteredDocuments) { document in
                    NavigationLink(destination: LegalDocumentDetailView(document: document)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(document.title ?? "Document")
                                .font(.headline)
                            if let type = document.type {
                                Text(type)
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                            if let date = document.date {
                                Text(formatDate(date))
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Legal Aid")
        .refreshable {
            await loadDocuments()
        }
        .task {
            await loadDocuments()
        }
        .sheet(isPresented: $showCreateModal) {
            CreateLegalDocumentView(onDocumentCreated: {
                Task {
                    await loadDocuments()
                }
            })
        }
    }
    
    private func loadDocuments() async {
        isLoading = true
        error = nil
        
        do {
            let documentsResult = try await APIService.shared.getLegalDocuments()
            await MainActor.run {
                self.legalDocuments = documentsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "LegalAidView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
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

struct CreateLegalDocumentView: View {
    let onDocumentCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var title: String = ""
    @State private var type: String = "contract"
    @State private var content: String = ""
    @State private var date = Date()
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        NavigationStack {
            Form {
                ValidatedTextField("Title", text: $title, rules: [RequiredValidator()])
                
                Picker("Type", selection: $type) {
                    Text("Contract").tag("contract")
                    Text("Agreement").tag("agreement")
                    Text("Policy").tag("policy")
                    Text("License").tag("license")
                    Text("Other").tag("other")
                }
                
                DatePicker("Date", selection: $date, displayedComponents: .date)
                
                TextField("Content", text: $content, axis: .vertical)
                    .lineLimit(5...15)
            }
            .navigationTitle("Create Legal Document")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await saveDocument()
                    })
                    .disabled(title.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating document...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onDocumentCreated()
                }
            } message: {
                Text("Legal document created successfully")
            }
        }
    }
    
    private func saveDocument() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating legal document: \(title)", context: "CreateLegalDocumentView")
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            var data: [String: Any?] = [
                "title": title,
                "type": type,
                "date": formatter.string(from: date)
            ]
            if !content.isEmpty { data["content"] = content }
            
            _ = try await APIService.shared.createLegalDocument(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateLegalDocumentView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct LegalDocumentDetailView: View {
    let document: LegalDocument
    @State private var isLoading = false
    @State private var fullDocument: LegalDocument?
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
                    if let fullDocument = fullDocument {
                        if isEditing {
                            EditLegalDocumentView(document: fullDocument, onDocumentUpdated: {
                                Task { await loadDocumentDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullDocument.title ?? "Document")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            
                            if let type = fullDocument.type {
                                Text("Type: \(type)")
                                    .font(.body)
                            }
                            
                            if let date = fullDocument.date {
                                Text("Date: \(formatDate(date))")
                                    .font(.body)
                            }
                            
                            if let content = fullDocument.content {
                                Text(content)
                                    .font(.body)
                                    .padding(.top)
                            }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading document details...")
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
        .navigationTitle("Document")
        .toolbar {
            if !isEditing, fullDocument != nil {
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
        .alert("Delete Legal Document", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deleteLegalDocument()
                }
            }
        } message: {
            Text("Are you sure you want to delete this legal document? This action cannot be undone.")
        }
        .task {
            await loadDocumentDetails()
        }
    }
    
    private func loadDocumentDetails() async {
        isLoading = true
        do {
            // Use existing document data
            await MainActor.run {
                self.fullDocument = document
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "LegalDocumentDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deleteLegalDocument() async {
        isDeleting = true
        do {
            try await APIService.shared.deleteLegalDocument(id: document.id)
            ErrorLoggingService.shared.logInfo("Deleted legal document: \(document.id)", context: "LegalDocumentDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "LegalDocumentDetailView")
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

struct EditLegalDocumentView: View {
    let document: LegalDocument
    let onDocumentUpdated: () -> Void
    let onCancel: () -> Void
    @State private var title: String = ""
    @State private var type: String = "contract"
    @State private var content: String = ""
    @State private var date = Date()
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        Form {
            ValidatedTextField("Title", text: $title, rules: [RequiredValidator()])
            
            Picker("Type", selection: $type) {
                Text("Contract").tag("contract")
                Text("Agreement").tag("agreement")
                Text("Policy").tag("policy")
                Text("License").tag("license")
                Text("Other").tag("other")
            }
            
            DatePicker("Date", selection: $date, displayedComponents: .date)
            
            TextField("Content", text: $content, axis: .vertical)
                .lineLimit(5...15)
        }
        .navigationTitle("Edit Legal Document")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updateDocument()
                })
                .disabled(title.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updateDocument()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating document...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onDocumentUpdated()
            }
        } message: {
            Text("Legal document updated successfully")
        }
        .onAppear {
            populateFields()
        }
    }
    
    private func populateFields() {
        title = document.title ?? ""
        type = document.type ?? "contract"
        content = document.content ?? ""
        
        if let dateString = document.date {
            let formatter = ISO8601DateFormatter()
            if let dateValue = formatter.date(from: dateString) {
                date = dateValue
            }
        }
    }
    
    private func updateDocument() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating legal document: \(document.id)", context: "EditLegalDocumentView")
        
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        
        do {
            var data: [String: Any?] = [
                "title": title,
                "type": type,
                "date": formatter.string(from: date)
            ]
            if !content.isEmpty { data["content"] = content }
            
            _ = try await APIService.shared.updateLegalDocument(id: document.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditLegalDocumentView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

#Preview {
    LegalAidView()
}

