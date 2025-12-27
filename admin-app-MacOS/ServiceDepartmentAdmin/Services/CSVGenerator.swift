//
//  CSVGenerator.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

/// Utility for generating CSV files from data
struct CSVGenerator {
    
    /// Generates CSV content from an array of dictionaries
    /// - Parameters:
    ///   - data: Array of dictionaries representing rows
    ///   - headers: Optional custom headers. If nil, uses keys from first row
    /// - Returns: CSV string
    static func generate<T: Encodable>(from data: [T], headers: [String]? = nil) throws -> String {
        guard !data.isEmpty else {
            return ""
        }
        
        // Convert to dictionaries
        let encoder = JSONEncoder()
        let jsonData = try encoder.encode(data)
        guard let jsonArray = try JSONSerialization.jsonObject(with: jsonData) as? [[String: Any]] else {
            throw CSVError.invalidData
        }
        
        // Determine headers
        let csvHeaders: [String]
        if let customHeaders = headers {
            csvHeaders = customHeaders
        } else if let firstRow = jsonArray.first {
            csvHeaders = Array(firstRow.keys).sorted()
        } else {
            throw CSVError.emptyData
        }
        
        // Build CSV
        var csv = ""
        
        // Add headers
        csv += csvHeaders.map { escapeCSVField($0) }.joined(separator: ",") + "\n"
        
        // Add rows
        for row in jsonArray {
            let values = csvHeaders.map { header in
                let value = row[header] ?? ""
                return escapeCSVField(String(describing: value))
            }
            csv += values.joined(separator: ",") + "\n"
        }
        
        return csv
    }
    
    /// Generates CSV from a simple array of string arrays
    /// - Parameters:
    ///   - rows: Array of string arrays (first row should be headers)
    /// - Returns: CSV string
    static func generate(from rows: [[String]]) -> String {
        guard !rows.isEmpty else { return "" }
        
        return rows.map { row in
            row.map { escapeCSVField($0) }.joined(separator: ",")
        }.joined(separator: "\n")
    }
    
    /// Escapes CSV field values
    private static func escapeCSVField(_ field: String) -> String {
        // If field contains comma, newline, or quote, wrap in quotes and escape quotes
        if field.contains(",") || field.contains("\n") || field.contains("\"") {
            let escaped = field.replacingOccurrences(of: "\"", with: "\"\"")
            return "\"\(escaped)\""
        }
        return field
    }
    
    /// Saves CSV content to a file
    /// - Parameters:
    ///   - content: CSV string content
    ///   - fileName: Desired file name (without extension)
    /// - Returns: URL of saved file
    static func saveToFile(content: String, fileName: String) throws -> URL {
        let fileManager = FileManager.default
        let tempDir = fileManager.temporaryDirectory
        let fileURL = tempDir.appendingPathComponent("\(fileName).csv")
        
        try content.write(to: fileURL, atomically: true, encoding: .utf8)
        
        return fileURL
    }
}

enum CSVError: LocalizedError {
    case invalidData
    case emptyData
    case fileWriteError
    
    var errorDescription: String? {
        switch self {
        case .invalidData:
            return "Invalid data format for CSV generation"
        case .emptyData:
            return "No data to export"
        case .fileWriteError:
            return "Failed to write CSV file"
        }
    }
}

