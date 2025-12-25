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
    @State private var errorMessage: String?
    @State private var searchText: String = ""
    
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
            TextField("Search documents...", text: $searchText)
                .textFieldStyle(.roundedBorder)
                .padding()
            
            if isLoading {
                ProgressView("Loading documents...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                Text("Error: \(error)")
                    .foregroundColor(.red)
                    .padding()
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
    }
    
    private func loadDocuments() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let documentsResult = try await APIService.shared.getLegalDocuments()
            await MainActor.run {
                self.legalDocuments = documentsResult
                self.isLoading = false
            }
        } catch {
            await MainActor.run {
                self.errorMessage = error.localizedDescription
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

struct LegalDocumentDetailView: View {
    let document: LegalDocument
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(document.title ?? "Document")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let type = document.type {
                    Text("Type: \(type)")
                        .font(.body)
                }
                
                if let date = document.date {
                    Text("Date: \(date)")
                        .font(.body)
                }
                
                if let content = document.content {
                    Text(content)
                        .font(.body)
                        .padding(.top)
                }
            }
            .padding()
        }
        .navigationTitle("Document")
    }
}

#Preview {
    LegalAidView()
}

