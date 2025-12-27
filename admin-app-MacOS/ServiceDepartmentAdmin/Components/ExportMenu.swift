//
//  ExportMenu.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

/// Menu component for export options
struct ExportMenu: View {
    let onExportCSV: () -> Void
    let onExportPDF: (() -> Void)?
    
    init(onExportCSV: @escaping () -> Void, onExportPDF: (() -> Void)? = nil) {
        self.onExportCSV = onExportCSV
        self.onExportPDF = onExportPDF
    }
    
    var body: some View {
        Menu {
            Button(action: onExportCSV) {
                Label("Export as CSV", systemImage: "doc.text")
            }
            
            if let onExportPDF = onExportPDF {
                Button(action: onExportPDF) {
                    Label("Export as PDF", systemImage: "doc.fill")
                }
            }
        } label: {
            Image(systemName: "square.and.arrow.up")
        }
    }
}

/// View modifier for adding export functionality
struct ExportableModifier: ViewModifier {
    let exportAction: () -> Void
    
    func body(content: Content) -> some View {
        content
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    ExportMenu(onExportCSV: exportAction)
                }
            }
    }
}

extension View {
    /// Adds export menu to a view
    /// - Parameter exportAction: Action to perform when export is triggered
    func exportable(exportAction: @escaping () -> Void) -> some View {
        modifier(ExportableModifier(exportAction: exportAction))
    }
}

