//
//  EmailsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct EmailsView: View {
    @State private var emails: [Email] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var selectedFolder: EmailFolder = .inbox
    @State private var searchText: String = ""
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    enum EmailFolder: String, CaseIterable {
        case inbox = "Inbox"
        case sent = "Sent"
        case drafts = "Drafts"
    }
    
    var filteredEmails: [Email] {
        if searchText.isEmpty {
            return emails
        }
        return emails.filter { email in
            (email.subject?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (email.from?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (email.to?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                HStack {
                    Picker("Folder", selection: $selectedFolder) {
                        ForEach(EmailFolder.allCases, id: \.self) { folder in
                            Text(folder.rawValue).tag(folder)
                        }
                    }
                    .onChange(of: selectedFolder) { oldValue, newValue in
                        Task {
                            await loadEmails()
                        }
                    }
                    
                    TextField("Search emails...", text: $searchText)
                        .textFieldStyle(.roundedBorder)
                }
                .padding()
                
                if isLoading {
                    ProgressView("Loading emails...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadEmails()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if filteredEmails.isEmpty {
                    EmptyStateView(
                        icon: "envelope",
                        title: "No Emails",
                        message: searchText.isEmpty
                            ? "No emails in \(selectedFolder.rawValue)"
                            : "No emails found matching '\(searchText)'",
                        actionTitle: nil,
                        action: nil
                    )
                } else {
                    List(filteredEmails) { email in
                        NavigationLink(destination: EmailDetailView(email: email)) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(email.subject ?? "No Subject")
                                    .font(.headline)
                                if let from = email.from {
                                    Text("From: \(from)")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let date = email.date {
                                    Text(formatDate(date))
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Emails")
        .refreshable {
            await loadEmails()
        }
        .task {
            await loadEmails()
        }
    }
    
    private func loadEmails() async {
        isLoading = true
        error = nil
        
        do {
            let emailsResult = try await APIService.shared.getEmails(folder: selectedFolder.rawValue.lowercased())
            await MainActor.run {
                self.emails = emailsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EmailsView")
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
            displayFormatter.dateStyle = .short
            displayFormatter.timeStyle = .short
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}

struct EmailDetailView: View {
    let email: Email
    
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(email.subject ?? "Email")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                    
                    if let from = email.from {
                        Text("From: \(from)")
                    }
                    
                    if let to = email.to {
                        Text("To: \(to)")
                    }
                    
                    if let date = email.date {
                        Text("Date: \(date)")
                    }
                    
                    if let body = email.body {
                        Text(body)
                            .padding(.top)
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
    }
}

#Preview {
    EmailsView()
}

