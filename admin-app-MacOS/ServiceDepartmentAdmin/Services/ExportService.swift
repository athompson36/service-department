//
//  ExportService.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation
import SwiftUI
import AppKit
import UniformTypeIdentifiers

/// Utility for generating CSV content
struct CSVGenerator {
    /// Generates CSV content from encodable data
    static func generate<T: Encodable>(from data: [T], headers: [String]? = nil) throws -> String {
        guard !data.isEmpty else { return "" }
        
        let encoder = JSONEncoder()
        let jsonData = try encoder.encode(data)
        let jsonObjects = try JSONSerialization.jsonObject(with: jsonData) as? [[String: Any]] ?? []
        
        guard let firstObject = jsonObjects.first else { return "" }
        
        let keys = headers ?? Array(firstObject.keys).sorted()
        var csvString = keys.joined(separator: ",") + "\n"
        
        for object in jsonObjects {
            let row = keys.map { key -> String in
                let value = object[key]
                return escapeCSVValue(value)
            }.joined(separator: ",")
            csvString += row + "\n"
        }
        
        return csvString
    }
    
    /// Generates CSV content from string arrays
    static func generate(from rows: [[String]]) -> String {
        return rows.map { row in
            row.map { escapeCSVValue($0) }.joined(separator: ",")
        }.joined(separator: "\n")
    }
    
    /// Saves CSV content to a temporary file
    static func saveToFile(content: String, fileName: String) throws -> URL {
        let tempDirectory = FileManager.default.temporaryDirectory
        let fileURL = tempDirectory.appendingPathComponent(fileName).appendingPathExtension("csv")
        
        try content.write(to: fileURL, atomically: true, encoding: .utf8)
        return fileURL
    }
    
    /// Escapes a value for CSV format
    private static func escapeCSVValue(_ value: Any?) -> String {
        guard let value = value else { return "" }
        
        let stringValue: String
        if let string = value as? String {
            stringValue = string
        } else if let number = value as? NSNumber {
            stringValue = number.stringValue
        } else {
            stringValue = "\(value)"
        }
        
        // If the value contains comma, quote, or newline, wrap it in quotes and escape quotes
        if stringValue.contains(",") || stringValue.contains("\"") || stringValue.contains("\n") {
            let escaped = stringValue.replacingOccurrences(of: "\"", with: "\"\"")
            return "\"\(escaped)\""
        }
        
        return stringValue
    }
}

/// Service for exporting data in various formats
class ExportService: ObservableObject {
    static let shared = ExportService()
    
    private init() {}
    
    /// Exports data to CSV format
    /// - Parameters:
    ///   - data: Array of encodable items
    ///   - fileName: Name for the exported file
    ///   - headers: Optional custom headers
    /// - Returns: URL of the exported file
    func exportToCSV<T: Encodable>(data: [T], fileName: String, headers: [String]? = nil) throws -> URL {
        let csvContent = try CSVGenerator.generate(from: data, headers: headers)
        return try CSVGenerator.saveToFile(content: csvContent, fileName: fileName)
    }
    
    /// Exports array of dictionaries to CSV
    /// - Parameters:
    ///   - rows: Array of string arrays (first row should be headers)
    ///   - fileName: Name for the exported file
    /// - Returns: URL of the exported file
    func exportToCSV(rows: [[String]], fileName: String) throws -> URL {
        let csvContent = CSVGenerator.generate(from: rows)
        return try CSVGenerator.saveToFile(content: csvContent, fileName: fileName)
    }
    
    /// Presents a save panel for exporting a file
    /// - Parameters:
    ///   - fileURL: URL of the file to export
    ///   - fileName: Suggested file name
    ///   - completion: Called with the final file URL if saved, or nil if cancelled
    func presentSavePanel(fileURL: URL, fileName: String, completion: @escaping (URL?) -> Void) {
        DispatchQueue.main.async {
            let savePanel = NSSavePanel()
            savePanel.nameFieldStringValue = fileName
            savePanel.allowedContentTypes = [.commaSeparatedText]
            savePanel.canCreateDirectories = true
            
            savePanel.begin { response in
                if response == .OK, let destinationURL = savePanel.url {
                    do {
                        try FileManager.default.copyItem(at: fileURL, to: destinationURL)
                        completion(destinationURL)
                    } catch {
                        ErrorLoggingService.shared.log(error, context: "ExportService.presentSavePanel")
                        completion(nil)
                    }
                } else {
                    completion(nil)
                }
            }
        }
    }
    
    /// Quick export - creates CSV and presents save panel
    /// - Parameters:
    ///   - data: Array of encodable items
    ///   - fileName: Name for the exported file
    ///   - headers: Optional custom headers
    ///   - completion: Called when export completes
    func quickExportCSV<T: Encodable>(data: [T], fileName: String, headers: [String]? = nil, completion: @escaping (Bool) -> Void) {
        do {
            let fileURL = try exportToCSV(data: data, fileName: fileName, headers: headers)
            presentSavePanel(fileURL: fileURL, fileName: fileName) { finalURL in
                completion(finalURL != nil)
            }
        } catch {
            ErrorLoggingService.shared.log(error, context: "ExportService.quickExportCSV")
            completion(false)
        }
    }
}

/// Extension for common export formats
extension ExportService {
    /// Exports jobs to CSV
    func exportJobs(_ jobs: [Job]) throws -> URL {
        let rows: [[String]] = [
            ["ID", "Title", "Description", "Status", "Created"]
        ] + jobs.map { job in
            [
                job.id,
                job.title ?? "",
                job.description ?? "",
                job.status ?? "",
                job.createdAt ?? ""
            ]
        }
        return try exportToCSV(rows: rows, fileName: "jobs_export")
    }
    
    /// Exports customers to CSV
    func exportCustomers(_ customers: [Customer]) throws -> URL {
        let rows: [[String]] = [
            ["ID", "Name", "Email", "Phone", "Created"]
        ] + customers.map { customer in
            [
                customer.id,
                customer.name ?? "",
                customer.email ?? "",
                customer.phone ?? "",
                customer.createdAt ?? ""
            ]
        }
        return try exportToCSV(rows: rows, fileName: "customers_export")
    }
    
    /// Exports employees to CSV
    func exportEmployees(_ employees: [Employee]) throws -> URL {
        let rows: [[String]] = [
            ["ID", "Name", "Email", "Phone", "Role", "Active", "Hire Date"]
        ] + employees.map { employee in
            [
                employee.id,
                employee.name ?? "",
                employee.email ?? "",
                employee.phone ?? "",
                employee.role ?? "",
                (employee.isActive ?? false) ? "Yes" : "No",
                employee.hireDate ?? ""
            ]
        }
        return try exportToCSV(rows: rows, fileName: "employees_export")
    }
    
    /// Exports invoices to CSV
    func exportInvoices(_ invoices: [Invoice]) throws -> URL {
        let rows: [[String]] = [
            ["ID", "Invoice Number", "Customer", "Job ID", "Total", "Status", "Created"]
        ] + invoices.map { invoice in
            [
                invoice.id,
                invoice.invoiceNumber ?? "",
                invoice.customerName ?? "",
                invoice.jobId ?? "",
                invoice.total != nil ? String(format: "%.2f", invoice.total!) : "",
                invoice.status ?? "",
                invoice.createdAt ?? ""
            ]
        }
        return try exportToCSV(rows: rows, fileName: "invoices_export")
    }
    
    /// Exports quotes to CSV
    func exportQuotes(_ quotes: [Quote]) throws -> URL {
        let rows: [[String]] = [
            ["ID", "Quote Number", "Customer", "Total", "Status", "Date"]
        ] + quotes.map { quote in
            [
                quote.id,
                quote.quoteNumber ?? "",
                quote.customerName ?? "",
                quote.total != nil ? String(format: "%.2f", quote.total!) : "",
                quote.status ?? "",
                quote.createdAt ?? ""
            ]
        }
        return try exportToCSV(rows: rows, fileName: "quotes_export")
    }
    
    /// Exports payments to CSV
    func exportPayments(_ payments: [Payment]) throws -> URL {
        let rows: [[String]] = [
            ["ID", "Invoice", "Amount", "Method", "Date"]
        ] + payments.map { payment in
            [
                payment.id,
                payment.invoiceNumber ?? "",
                payment.amount != nil ? String(format: "%.2f", payment.amount!) : "",
                payment.paymentMethod ?? "",
                payment.paymentDate ?? ""
            ]
        }
        return try exportToCSV(rows: rows, fileName: "payments_export")
    }
}

