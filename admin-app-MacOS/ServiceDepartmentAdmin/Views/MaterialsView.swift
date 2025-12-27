//
//  MaterialsView.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

struct MaterialsView: View {
    @State private var parts: [Part] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    @State private var showImportModal = false
    @Environment(\.colorScheme) private var scheme
    @Environment(\.appTheme) private var theme
    
    var filteredParts: [Part] {
        if searchText.isEmpty {
            return parts
        }
        return parts.filter { part in
            (part.name?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (part.partNumber?.localizedCaseInsensitiveContains(searchText) ?? false) ||
            (part.description?.localizedCaseInsensitiveContains(searchText) ?? false)
        }
    }
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                HStack {
                    TextField("Search materials...", text: $searchText)
                        .textFieldStyle(.roundedBorder)
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "plus")
                    }
                    Button(action: { showImportModal = true }) {
                        Image(systemName: "square.and.arrow.down")
                    }
                    .help("Import from Vendor")
                }
                .padding()
                
                if isLoading {
                    ProgressView("Loading materials...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = error {
                    ErrorView(error: error) {
                        Task {
                            await loadParts()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if filteredParts.isEmpty {
                    EmptyStateView(
                        icon: "cube.box",
                        title: "No Materials",
                        message: searchText.isEmpty
                            ? "Add your first part or import from a vendor"
                            : "No materials found matching '\(searchText)'",
                        actionTitle: searchText.isEmpty ? "Add Part" : nil,
                        action: searchText.isEmpty ? { showCreateModal = true } : nil
                    )
                } else {
                    List(filteredParts) { part in
                        NavigationLink(destination: PartDetailView(part: part)) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(part.name ?? "Unnamed Part")
                                    .font(.headline)
                                if let partNumber = part.partNumber {
                                    Text("Part #: \(partNumber)")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let quantity = part.quantityOnHand {
                                    Text("Qty: \(quantity)")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                if let cost = part.unitCost {
                                    Text("Cost: $\(String(format: "%.2f", cost))")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Materials")
        .refreshable {
            await loadParts()
        }
        .task {
            await loadParts()
        }
        .sheet(isPresented: $showCreateModal) {
            CreatePartView(onPartCreated: {
                Task {
                    await loadParts()
                }
            })
        }
        .sheet(isPresented: $showImportModal) {
            VendorImportView(onImportCompleted: {
                Task {
                    await loadParts()
                }
            })
        }
    }
    
    private func loadParts() async {
        isLoading = true
        error = nil
        
        do {
            let partsResult = try await APIService.shared.getParts()
            await MainActor.run {
                self.parts = partsResult
                self.isLoading = false
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "MaterialsView")
            await MainActor.run {
                self.error = errorState
                self.isLoading = false
            }
        }
    }
}

struct PartDetailView: View {
    let part: Part
    @State private var isLoading = false
    @State private var fullPart: Part?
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
                    if let fullPart = fullPart {
                        if isEditing {
                            EditPartView(part: fullPart, onPartUpdated: {
                                Task { await loadPartDetails() }
                                isEditing = false
                            }, onCancel: {
                                isEditing = false
                            })
                        } else {
                            Text(fullPart.name ?? "Part Details")
                                .font(.largeTitle)
                                .fontWeight(.bold)
                            if let partNumber = fullPart.partNumber { Text("Part Number: \(partNumber)") }
                            if let description = fullPart.description { Text("Description: \(description)") }
                            if let quantity = fullPart.quantityOnHand { Text("Quantity on Hand: \(quantity)") }
                            if let cost = fullPart.unitCost { Text("Unit Cost: $\(String(format: "%.2f", cost))") }
                        }
                    } else if isLoading {
                        ProgressView()
                    } else {
                        Text("Loading part details...")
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
        .navigationTitle("Part Details")
        .toolbar {
            if !isEditing && fullPart != nil {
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
        .alert("Delete Part", isPresented: $showDeleteConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Delete", role: .destructive) {
                Task {
                    await deletePart()
                }
            }
        } message: {
            Text("Are you sure you want to delete this part? This action cannot be undone.")
        }
        .task {
            await loadPartDetails()
        }
    }
    
    private func loadPartDetails() async {
        isLoading = true
        do {
            let partDetails = try await APIService.shared.getPart(id: part.id)
            await MainActor.run {
                self.fullPart = partDetails
                self.isLoading = false
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "PartDetailView")
            await MainActor.run {
                self.isLoading = false
            }
        }
    }
    
    private func deletePart() async {
        isDeleting = true
        do {
            try await APIService.shared.deletePart(id: part.id)
            ErrorLoggingService.shared.logInfo("Deleted part: \(part.id)", context: "PartDetailView")
            await MainActor.run {
                dismiss()
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "PartDetailView")
            await MainActor.run {
                isDeleting = false
            }
        }
    }
}

struct CreatePartView: View {
    let onPartCreated: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var name: String = ""
    @State private var partNumber: String = ""
    @State private var description: String = ""
    @State private var quantity: String = ""
    @State private var unitCost: String = ""
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        NavigationStack {
            Form {
                ValidatedTextField("Name", text: $name, rules: [RequiredValidator()])
                TextField("Part Number", text: $partNumber)
                TextField("Description", text: $description, axis: .vertical)
                    .lineLimit(3...6)
                ValidatedTextField("Quantity", text: $quantity, rules: [IntegerValidator(min: 0, allowEmpty: true)], placeholder: "0")
                ValidatedTextField("Unit Cost", text: $unitCost, rules: [NumberValidator(min: 0, allowEmpty: true)], placeholder: "0.00")
            }
            .navigationTitle("Create Part")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: {
                        await savePart()
                    })
                    .disabled(name.isEmpty)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Creating part...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") {
                    dismiss()
                    onPartCreated()
                }
            } message: {
                Text("Part created successfully")
            }
        }
    }
    
    private func savePart() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Creating part: \(name)", context: "CreatePartView")
        
        do {
            var data: [String: Any?] = ["name": name]
            if !partNumber.isEmpty { data["part_number"] = partNumber }
            if !description.isEmpty { data["description"] = description }
            if let qty = Int(quantity) { data["quantity_on_hand"] = qty }
            if let cost = Double(unitCost) { data["unit_cost"] = cost }
            
            _ = try await APIService.shared.createPart(data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreatePartView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct EditPartView: View {
    let part: Part
    let onPartUpdated: () -> Void
    let onCancel: () -> Void
    @State private var name: String = ""
    @State private var partNumber: String = ""
    @State private var description: String = ""
    @State private var quantity: String = ""
    @State private var unitCost: String = ""
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        Form {
            ValidatedTextField("Name", text: $name, rules: [RequiredValidator()])
            TextField("Part Number", text: $partNumber)
            TextField("Description", text: $description, axis: .vertical)
                .lineLimit(3...6)
            ValidatedTextField("Quantity", text: $quantity, rules: [IntegerValidator(min: 0, allowEmpty: true)], placeholder: "0")
            ValidatedTextField("Unit Cost", text: $unitCost, rules: [NumberValidator(min: 0, allowEmpty: true)], placeholder: "0.00")
        }
        .navigationTitle("Edit Part")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    onCancel()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                AsyncButton("Save", action: {
                    await updatePart()
                })
                .disabled(name.isEmpty)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .errorAlert(error: $error, onRetry: {
            Task {
                await updatePart()
            }
        })
        .loadingOverlay(isLoading: isSaving, message: "Updating part...")
        .alert("Success", isPresented: $showSuccess) {
            Button("OK") {
                onPartUpdated()
            }
        } message: {
            Text("Part updated successfully")
        }
        .onAppear {
            name = part.name ?? ""
            partNumber = part.partNumber ?? ""
            description = part.description ?? ""
            if let qty = part.quantityOnHand {
                quantity = String(qty)
            }
            if let cost = part.unitCost {
                unitCost = String(format: "%.2f", cost)
            }
        }
    }
    
    private func updatePart() async {
        isSaving = true
        error = nil
        
        ErrorLoggingService.shared.logInfo("Updating part: \(part.id)", context: "EditPartView")
        
        do {
            var data: [String: Any?] = ["name": name]
            if !partNumber.isEmpty { data["part_number"] = partNumber }
            if !description.isEmpty { data["description"] = description }
            if let qty = Int(quantity) { data["quantity_on_hand"] = qty }
            if let cost = Double(unitCost) { data["unit_cost"] = cost }
            
            _ = try await APIService.shared.updatePart(id: part.id, data: data)
            
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "EditPartView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}

struct VendorImportView: View {
    let onImportCompleted: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var suppliers: [Supplier] = []
    @State private var selectedSupplierId: String = ""
    @State private var selectedFile: URL?
    @State private var isImporting = false
    @State private var importResult: VendorImportResult?
    @State private var showFilePicker = false
    @State private var showClarifications = false
    @State private var clarificationMappings: [String: String] = [:]
    @State private var error: ErrorState?
    
    var body: some View {
        NavigationStack {
            VStack(spacing: 20) {
                if isImporting {
                    ProgressView("Importing materials...")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let result = importResult {
                    ImportResultsView(result: result, onDismiss: {
                        dismiss()
                        onImportCompleted()
                    }, onResolveClarifications: {
                        showClarifications = true
                    })
                } else {
                    Form {
                        Section("Supplier") {
                            Picker("Select Supplier", selection: $selectedSupplierId) {
                                Text("Select a supplier...").tag("")
                                ForEach(suppliers) { supplier in
                                    Text(supplier.name).tag(supplier.id)
                                }
                            }
                            .disabled(suppliers.isEmpty)
                        }
                        
                        Section("File") {
                            if let file = selectedFile {
                                HStack {
                                    Text(file.lastPathComponent)
                                        .foregroundColor(.secondary)
                                    Spacer()
                                    Button("Change") {
                                        showFilePicker = true
                                    }
                                }
                            } else {
                                Button("Select File (CSV or Excel)") {
                                    showFilePicker = true
                                }
                            }
                        }
                        
                    }
                    .navigationTitle("Import from Vendor")
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Cancel") {
                                dismiss()
                            }
                        }
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Import") {
                                Task {
                                    await performImport()
                                }
                            }
                            .disabled(selectedSupplierId.isEmpty || selectedFile == nil || isImporting)
                        }
                    }
                    .fileImporter(
                        isPresented: $showFilePicker,
                        allowedContentTypes: [.commaSeparatedText, .spreadsheet, .data],
                        allowsMultipleSelection: false
                    ) { result in
                        switch result {
                        case .success(let urls):
                            if let url = urls.first {
                                selectedFile = url
                            }
                        case .failure(let fileError):
                            let errorState = ErrorHandler.handle(fileError)
                            ErrorLoggingService.shared.log(fileError, context: "VendorImportView.filePicker")
                            error = errorState
                        }
                    }
                    .errorAlert(error: $error)
                }
            }
            .task {
                await loadSuppliers()
            }
            .sheet(isPresented: $showClarifications) {
                if let result = importResult {
                    ClarificationResolutionView(
                        clarifications: result.clarifications,
                        onResolved: { mappings in
                            clarificationMappings = mappings
                            Task {
                                await resolveClarifications(mappings: mappings)
                            }
                        }
                    )
                }
            }
            .padding()
            .background(Color(.windowBackgroundColor))
            .presentationDetents([.large])
            .presentationDragIndicator(.visible)
        }
    }
    
    private func loadSuppliers() async {
        do {
            let suppliersResult = try await APIService.shared.getSuppliers()
            await MainActor.run {
                self.suppliers = suppliersResult
                if !suppliersResult.isEmpty && selectedSupplierId.isEmpty {
                    selectedSupplierId = suppliersResult[0].id
                }
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "VendorImportView.loadSuppliers")
            await MainActor.run {
                self.error = errorState
            }
        }
    }
    
    private func performImport() async {
        guard let fileURL = selectedFile else { return }
        
        isImporting = true
        error = nil
        
        do {
            let fileData = try Data(contentsOf: fileURL)
            let fileName = fileURL.lastPathComponent
            
            let result = try await APIService.shared.importVendorMaterialList(
                fileData: fileData,
                fileName: fileName,
                supplierId: selectedSupplierId,
                skipHeader: true,
                autoResolveClarifications: false
            )
            
            await MainActor.run {
                self.importResult = result
                self.isImporting = false
                
                if !result.clarifications.isEmpty {
                    showClarifications = true
                }
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "VendorImportView.performImport")
            await MainActor.run {
                self.error = errorState
                isImporting = false
            }
        }
    }
    
    private func resolveClarifications(mappings: [String: String]) async {
        guard let result = importResult else { return }
        
        do {
            try await APIService.shared.resolveClarifications(
                clarifications: result.clarifications,
                mappings: mappings
            )
            
            // Re-import with resolved mappings
            await performImport()
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "VendorImportView.resolveClarifications")
            await MainActor.run {
                self.error = errorState
            }
        }
    }
}

struct ImportResultsView: View {
    let result: VendorImportResult
    let onDismiss: () -> Void
    let onResolveClarifications: () -> Void
    
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Import Complete")
                .font(.largeTitle)
                .fontWeight(.bold)
            
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("Imported:")
                    Spacer()
                    Text("\(result.imported)")
                        .fontWeight(.semibold)
                }
                
                HStack {
                    Text("Updated:")
                    Spacer()
                    Text("\(result.updated)")
                        .fontWeight(.semibold)
                }
                
                if !result.errors.isEmpty {
                    HStack {
                        Text("Errors:")
                        Spacer()
                        Text("\(result.errors.count)")
                            .foregroundColor(.red)
                            .fontWeight(.semibold)
                    }
                }
                
                if !result.warnings.isEmpty {
                    HStack {
                        Text("Warnings:")
                        Spacer()
                        Text("\(result.warnings.count)")
                            .foregroundColor(.orange)
                            .fontWeight(.semibold)
                    }
                }
            }
            .padding()
            .background(Color(NSColor.controlBackgroundColor))
            .cornerRadius(8)
            
            if !result.clarifications.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Clarifications Needed")
                        .font(.headline)
                    Text("\(result.clarifications.count) column(s) need clarification")
                        .font(.caption)
                        .foregroundColor(.secondary)
                    
                    Button("Resolve Clarifications") {
                        onResolveClarifications()
                    }
                }
                .padding()
                .background(Color.orange.opacity(0.1))
                .cornerRadius(8)
            }
            
            if !result.errors.isEmpty {
                ScrollView {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Errors:")
                            .font(.headline)
                        ForEach(result.errors.indices, id: \.self) { index in
                            let error = result.errors[index]
                            Text("Row \(error.row): \(error.error)")
                                .font(.caption)
                                .foregroundColor(.red)
                        }
                    }
                }
                .frame(maxHeight: 200)
            }
            
            Spacer()
            
            Button("Done") {
                onDismiss()
            }
            .frame(maxWidth: .infinity)
        }
        .padding()
        .frame(width: 500, height: 600)
    }
}

struct ClarificationResolutionView: View {
    let clarifications: [ClarificationRequest]
    let onResolved: ([String: String]) -> Void
    @Environment(\.dismiss) var dismiss
    @State private var mappings: [String: String] = [:]
    
    var body: some View {
        NavigationView {
            Form {
                ForEach(clarifications.indices, id: \.self) { index in
                    let clarification = clarifications[index]
                    Section {
                        Text(clarification.issue)
                            .font(.caption)
                            .foregroundColor(.secondary)
                        
                        Text("Sample values: \(clarification.sampleValues.prefix(3).joined(separator: ", "))")
                            .font(.caption)
                            .foregroundColor(.secondary)
                        
                        Picker("Map to:", selection: Binding(
                            get: { mappings[clarification.column] ?? "" },
                            set: { mappings[clarification.column] = $0 }
                        )) {
                            Text("Select field...").tag("")
                            ForEach(clarification.suggestedMappings, id: \.field) { mapping in
                                Text("\(mapping.field) (confidence: \(Int(mapping.confidence * 100))%)")
                                    .tag(mapping.field)
                            }
                        }
                    } header: {
                        Text("Column: \(clarification.column)")
                    }
                }
            }
            .navigationTitle("Resolve Clarifications")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Apply") {
                        onResolved(mappings)
                        dismiss()
                    }
                    .disabled(mappings.values.contains(""))
                }
            }
        }
        .frame(width: 600, height: 500)
    }
}

#Preview {
    MaterialsView()
}

