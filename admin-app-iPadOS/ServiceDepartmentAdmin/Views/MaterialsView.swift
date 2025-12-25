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
    @State private var errorMessage: String?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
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
        VStack {
            HStack {
                TextField("Search materials...", text: $searchText)
                    .textFieldStyle(.roundedBorder)
                Button(action: { showCreateModal = true }) {
                    Image(systemName: "plus")
                }
            }
            .padding()
            
            if isLoading {
                ProgressView("Loading materials...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = errorMessage {
                Text("Error: \(error)")
                    .foregroundColor(.red)
                    .padding()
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
    }
    
    private func loadParts() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let partsResult = try await APIService.shared.getParts()
            await MainActor.run {
                self.parts = partsResult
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

struct PartDetailView: View {
    let part: Part
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(part.name ?? "Part Details")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                
                if let partNumber = part.partNumber {
                    Text("Part Number: \(partNumber)")
                        .font(.body)
                }
                
                if let description = part.description {
                    Text("Description: \(description)")
                        .font(.body)
                }
                
                if let quantity = part.quantityOnHand {
                    Text("Quantity on Hand: \(quantity)")
                        .font(.body)
                }
                
                if let cost = part.unitCost {
                    Text("Unit Cost: $\(String(format: "%.2f", cost))")
                        .font(.body)
                }
            }
            .padding()
        }
        .navigationTitle("Part Details")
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
    
    var body: some View {
        NavigationView {
            Form {
                TextField("Name", text: $name)
                TextField("Part Number", text: $partNumber)
                TextField("Description", text: $description, axis: .vertical)
                    .lineLimit(3...6)
                TextField("Quantity", text: $quantity)
                TextField("Unit Cost", text: $unitCost)
            }
            .navigationTitle("Create Part")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            await savePart()
                        }
                    }
                    .disabled(isSaving || name.isEmpty)
                }
            }
        }
    }
    
    private func savePart() async {
        isSaving = true
        do {
            var data: [String: Any?] = ["name": name]
            if !partNumber.isEmpty { data["part_number"] = partNumber }
            if !description.isEmpty { data["description"] = description }
            if let qty = Int(quantity) { data["quantity_on_hand"] = qty }
            if let cost = Double(unitCost) { data["unit_cost"] = cost }
            
            _ = try await APIService.shared.createPart(data: data)
            await MainActor.run {
                dismiss()
                onPartCreated()
            }
        } catch {
            isSaving = false
        }
    }
}

#Preview {
    MaterialsView()
}

