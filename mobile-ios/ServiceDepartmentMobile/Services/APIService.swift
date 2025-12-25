//
//  APIService.swift
//  ServiceDepartmentMobile
//
//  Created on 2025-01-20.
//

import Foundation

class APIService {
    static let shared = APIService()
    
    private var baseURL: String?
    private var apiKey: String?
    private let session = URLSession.shared
    
    private init() {}
    
    func configure(baseURL: String, apiKey: String) {
        self.baseURL = baseURL
        self.apiKey = apiKey
    }
    
    func clearConfiguration() {
        self.baseURL = nil
        self.apiKey = nil
    }
    
    // MARK: - Health Check
    
    func getHealth() async throws -> HealthResponse {
        return try await request(endpoint: "/health", method: "GET")
    }
    
    // MARK: - Jobs
    
    func getJobs() async throws -> [Job] {
        return try await request(endpoint: "/jobs", method: "GET")
    }
    
    // MARK: - Customers
    
    func getCustomers() async throws -> [Customer] {
        return try await request(endpoint: "/customers", method: "GET")
    }
    
    // MARK: - Generic Request
    
    private func request<T: Decodable>(endpoint: String, method: String = "GET", body: Encodable? = nil) async throws -> T {
        guard let baseURL = baseURL else {
            throw APIError.notConfigured
        }
        
        guard let url = URL(string: "\(baseURL)\(endpoint)") else {
            throw APIError.invalidURL
        }
        
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        
        if let apiKey = apiKey {
            request.setValue(apiKey, forHTTPHeaderField: "x-api-key")
        }
        
        if let body = body {
            request.httpBody = try JSONEncoder().encode(body)
        }
        
        let (data, response) = try await session.data(for: request)
        
        guard let httpResponse = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }
        
        guard (200...299).contains(httpResponse.statusCode) else {
            if let errorData = try? JSONDecoder().decode(APIErrorResponse.self, from: data) {
                throw APIError.serverError(errorData.message ?? "Server error")
            }
            throw APIError.httpError(httpResponse.statusCode)
        }
        
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw APIError.decodingError(error)
        }
    }
}

// MARK: - Models

struct HealthResponse: Codable {
    let status: String
    let timestamp: String?
}

struct Job: Codable, Identifiable {
    let id: String
    let title: String?
    let description: String?
    let status: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case title
        case description
        case status
        case createdAt = "created_at"
    }
}

struct Customer: Codable, Identifiable {
    let id: String
    let name: String?
    let email: String?
    let phone: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case name
        case email
        case phone
        case createdAt = "created_at"
    }
}

struct APIErrorResponse: Codable {
    let message: String?
    let error: String?
}

enum APIError: LocalizedError {
    case notConfigured
    case invalidURL
    case invalidResponse
    case httpError(Int)
    case serverError(String)
    case decodingError(Error)
    
    var errorDescription: String? {
        switch self {
        case .notConfigured:
            return "API service not configured"
        case .invalidURL:
            return "Invalid URL"
        case .invalidResponse:
            return "Invalid response"
        case .httpError(let code):
            return "HTTP error: \(code)"
        case .serverError(let message):
            return message
        case .decodingError(let error):
            return "Decoding error: \(error.localizedDescription)"
        }
    }
}


