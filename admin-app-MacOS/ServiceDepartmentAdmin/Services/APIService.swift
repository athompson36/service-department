//
//  APIService.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import Foundation

class APIService {
    static let shared = APIService()
    
    private var baseURL: String?
    private var jwtToken: String?
    
    // Custom URLSession configuration for local network access
    private lazy var session: URLSession = {
        let configuration = URLSessionConfiguration.default
        configuration.allowsCellularAccess = true
        configuration.allowsConstrainedNetworkAccess = true
        configuration.allowsExpensiveNetworkAccess = true
        configuration.waitsForConnectivity = false
        configuration.timeoutIntervalForRequest = 30.0
        configuration.timeoutIntervalForResource = 60.0
        return URLSession(configuration: configuration)
    }()
    
    // Request caching to prevent duplicate requests
    private var pendingRequests: [String: Task<Any, Error>] = [:]
    private var requestCache: [String: (data: Any, timestamp: Date)] = [:]
    private let cacheTTL: TimeInterval = 5.0 // 5 seconds cache
    private let requestQueue = DispatchQueue(label: "com.servicedepartment.api.queue")
    
    private init() {}
    
    func configure(baseURL: String, jwtToken: String) {
        self.baseURL = baseURL
        self.jwtToken = jwtToken
    }
    
    func clearConfiguration() {
        self.baseURL = nil
        self.jwtToken = nil
    }
    
    // MARK: - Health Check
    
    func getHealth() async throws -> HealthResponse {
        // Backend endpoint: GET /api/health (public, no auth needed)
        let publicBaseURL = baseURL?.replacingOccurrences(of: "/api/v1", with: "/api") ?? baseURL ?? ""
        let healthURL = "\(publicBaseURL)/health"
        print("🌐 [API] Health check URL: \(healthURL)")
        guard let url = URL(string: healthURL) else {
            print("❌ [API] Invalid health check URL: \(healthURL)")
            throw APIError.invalidURL
        }
        
        var request = URLRequest(url: url)
        request.httpMethod = "GET"
        
        print("🌐 [API] Sending health check request...")
        let startTime = Date()
        do {
            let (data, response) = try await session.data(for: request)
            let duration = Date().timeIntervalSince(startTime)
            print("🌐 [API] Health check completed in \(String(format: "%.2f", duration))s")
        
            guard let httpResponse = response as? HTTPURLResponse else {
                print("❌ [API] Health check response is not HTTPURLResponse: \(type(of: response))")
                throw APIError.invalidResponse
            }
            
            print("🌐 [API] Health check HTTP Status: \(httpResponse.statusCode)")
            print("🌐 [API] Health check Response headers: \(httpResponse.allHeaderFields)")
            print("🌐 [API] Health check Response data size: \(data.count) bytes")
            
            guard (200...299).contains(httpResponse.statusCode) else {
                if let responseString = String(data: data, encoding: .utf8) {
                    print("❌ [API] Health check failed. Response: \(responseString.prefix(500))")
                }
                throw APIError.httpError(httpResponse.statusCode)
            }
            
            let healthResponse = try JSONDecoder().decode(HealthResponse.self, from: data)
            print("✅ [API] Health check successful")
            return healthResponse
        } catch {
            let duration = Date().timeIntervalSince(startTime)
            print("❌ [API] Health check failed after \(String(format: "%.2f", duration))s")
            print("❌ [API] Error type: \(type(of: error))")
            print("❌ [API] Error: \(error.localizedDescription)")
            if let urlError = error as? URLError {
                print("❌ [API] URLError code: \(urlError.code.rawValue)")
                print("❌ [API] URLError userInfo: \(urlError.userInfo)")
            }
            throw error
        }
    }
    
    // MARK: - Health
    
    func getSystemHealth() async throws -> SystemHealth {
        let response: APIResponseWrapper<SystemHealth> = try await request(endpoint: "/health/system", method: "GET")
        return response.data
    }
    
    func getEndpointHealth() async throws -> [EndpointHealth] {
        // Backend returns { data: [...], summary: {...} }
        // The data field is an array of EndpointHealth objects
        // Need to handle the case where endpoints might be in a different format
        struct EndpointHealthResponse: Decodable {
            let data: [EndpointHealth]
            let summary: HealthSummary?
        }
        let response: EndpointHealthResponse = try await request(endpoint: "/health/endpoints", method: "GET")
        return response.data
    }
    
    func resetHealthMetrics() async throws {
        _ = try await request(endpoint: "/health/reset-metrics", method: "POST", body: nil) as EmptyResponse
    }
    
    // MARK: - Jobs
    
    func getJobs() async throws -> [Job] {
        let response: PaginatedResponse<Job> = try await request(endpoint: "/jobs", method: "GET")
        return response.data
    }
    
    func getJob(id: String) async throws -> Job {
        let response: APIResponseWrapper<Job> = try await request(endpoint: "/jobs/\(id)", method: "GET")
        return response.data
    }
    
    func createJob(data: [String: Any?]) async throws -> Job {
        let response: APIResponseWrapper<Job> = try await request(endpoint: "/jobs", method: "POST", body: data)
        return response.data
    }
    
    // MARK: - Customers
    
    func getCustomers() async throws -> [Customer] {
        let response: PaginatedResponse<Customer> = try await request(endpoint: "/customers", method: "GET")
        return response.data
    }
    
    func getCustomer(id: String) async throws -> Customer {
        let response: APIResponseWrapper<Customer> = try await request(endpoint: "/customers/\(id)", method: "GET")
        return response.data
    }
    
    func createCustomer(data: [String: Any?]) async throws -> Customer {
        let response: APIResponseWrapper<Customer> = try await request(endpoint: "/customers", method: "POST", body: data)
        return response.data
    }
    
    // MARK: - Employees
    
    func getEmployees() async throws -> [Employee] {
        let response: APIResponseWrapper<[Employee]> = try await request(endpoint: "/employees", method: "GET")
        return response.data
    }
    
    func getEmployee(id: String) async throws -> Employee {
        let response: APIResponseWrapper<Employee> = try await request(endpoint: "/employees/\(id)", method: "GET")
        return response.data
    }
    
    func createEmployee(data: [String: Any?]) async throws -> Employee {
        let response: APIResponseWrapper<Employee> = try await request(endpoint: "/employees", method: "POST", body: data)
        return response.data
    }
    
    // MARK: - Invoices
    
    func getInvoices() async throws -> [Invoice] {
        let response: PaginatedResponse<Invoice> = try await request(endpoint: "/invoices", method: "GET")
        return response.data
    }
    
    // MARK: - Quotes
    
    func getQuotes() async throws -> [Quote] {
        let response: PaginatedResponse<Quote> = try await request(endpoint: "/quotes", method: "GET")
        return response.data
    }
    
    func getQuote(id: String) async throws -> Quote {
        let response: APIResponseWrapper<Quote> = try await request(endpoint: "/quotes/\(id)", method: "GET")
        return response.data
    }
    
    func createQuote(data: [String: Any?]) async throws -> Quote {
        let response: APIResponseWrapper<Quote> = try await request(endpoint: "/quotes", method: "POST", body: data)
        return response.data
    }
    
    // MARK: - Parts/Materials
    
    func getParts() async throws -> [Part] {
        let response: APIResponseWrapper<[Part]> = try await request(endpoint: "/parts", method: "GET")
        return response.data
    }
    
    func getPart(id: String) async throws -> Part {
        let response: APIResponseWrapper<Part> = try await request(endpoint: "/parts/\(id)", method: "GET")
        return response.data
    }
    
    func createPart(data: [String: Any?]) async throws -> Part {
        let response: APIResponseWrapper<Part> = try await request(endpoint: "/parts", method: "POST", body: data)
        return response.data
    }
    
    // MARK: - Time Cards
    
    func getTimeCards(employeeId: String, startDate: String, endDate: String) async throws -> [TimeCard] {
        let params = "startDate=\(startDate)&endDate=\(endDate)"
        let response: APIResponseWrapper<[TimeCard]> = try await request(endpoint: "/employees/\(employeeId)/time-cards?\(params)", method: "GET")
        return response.data
    }
    
    func getAllTimeCards(startDate: String, endDate: String) async throws -> [TimeCard] {
        // Backend doesn't have a standalone /time-cards endpoint
        return []
    }
    
    // MARK: - Payroll
    
    func getPayrollRuns() async throws -> [PayrollRun] {
        let response: PayrollRunsResponse = try await request(endpoint: "/payroll/runs", method: "GET")
        return response.runs
    }
    
    func getPayrollRun(id: String) async throws -> PayrollRunDetails {
        return try await request(endpoint: "/payroll/runs/\(id)", method: "GET")
    }
    
    func createPayrollRun(data: [String: Any?]) async throws -> PayrollRun {
        let response: APIResponseWrapper<PayrollRun> = try await request(endpoint: "/payroll/runs", method: "POST", body: data)
        return response.data
    }
    
    // MARK: - Payments
    
    func getPayments() async throws -> [Payment] {
        let response: APIResponseWrapper<[Payment]> = try await request(endpoint: "/payments", method: "GET")
        return response.data
    }
    
    // MARK: - Reports
    
    func generateReport(type: String, startDate: String, endDate: String) async throws -> ReportData {
        let params = "startDate=\(startDate)&endDate=\(endDate)"
        let endpoint: String
        switch type.lowercased() {
        case "revenue":
            endpoint = "/reports/revenue?\(params)"
        case "expenses", "expense":
            endpoint = "/reports/expenses?\(params)"
        case "profit-loss", "profitloss", "pl":
            endpoint = "/reports/profit-loss?\(params)"
        case "cash-flow", "cashflow":
            endpoint = "/reports/cash-flow?\(params)"
        case "jobs", "job":
            endpoint = "/reports/jobs?\(params)"
        case "materials", "material":
            endpoint = "/reports/materials?\(params)"
        case "tax":
            endpoint = "/reports/tax?\(params)"
        case "customers", "customer":
            endpoint = "/reports/customers?\(params)"
        case "schedule", "scheduling":
            endpoint = "/reports/schedule?\(params)"
        default:
            endpoint = "/reports/revenue?\(params)"
        }
        let response: APIResponseWrapper<ReportData> = try await request(endpoint: endpoint, method: "GET")
        return response.data
    }
    
    // MARK: - Scheduling
    
    func getSchedules(date: String) async throws -> [Schedule] {
        var params: [String] = []
        if !date.isEmpty {
            let dateFormatter = ISO8601DateFormatter()
            dateFormatter.formatOptions = [.withFullDate, .withDashSeparatorInDate]
            if let startDate = dateFormatter.date(from: date) {
                let endDate = Calendar.current.date(byAdding: .day, value: 7, to: startDate) ?? startDate
                params.append("startDate=\(dateFormatter.string(from: startDate))")
                params.append("endDate=\(dateFormatter.string(from: endDate))")
            } else {
                params.append("date=\(date)")
            }
        }
        let queryString = params.isEmpty ? "" : "?\(params.joined(separator: "&"))"
        let response: APIResponseWrapper<[Schedule]> = try await request(endpoint: "/scheduling/upcoming\(queryString)", method: "GET")
        return response.data
    }
    
    // MARK: - Emails
    
    func getEmails(folder: String) async throws -> [Email] {
        let params = folder.isEmpty ? "" : "?folder=\(folder)"
        let response: APIResponseWrapper<[Email]> = try await request(endpoint: "/emails\(params)", method: "GET")
        return response.data
    }
    
    // MARK: - Bookkeeping
    
    func getBookkeepingEntries(startDate: String, endDate: String) async throws -> [BookkeepingEntry] {
        // Backend doesn't have /bookkeeping/entries endpoint
        return []
    }
    
    func createBookkeepingEntry(data: [String: Any?]) async throws -> BookkeepingEntry {
        throw APIError.notConfigured
    }
    
    // MARK: - Tax
    
    func getTaxSummary(year: Int, quarter: Int?) async throws -> TaxSummary {
        let startDate: String
        let endDate: String
        
        if let quarter = quarter {
            let startMonth = (quarter - 1) * 3
            let endMonth = quarter * 3 - 1
            startDate = "\(year)-\(String(format: "%02d", startMonth + 1))-01"
            let daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
            let lastDay = daysInMonth[endMonth]
            endDate = "\(year)-\(String(format: "%02d", endMonth + 1))-\(lastDay)"
        } else {
            startDate = "\(year)-01-01"
            endDate = "\(year)-12-31"
        }
        
        let body: [String: Any?] = [
            "startDate": startDate,
            "endDate": endDate
        ]
        let response: APIResponseWrapper<TaxSummary> = try await request(endpoint: "/tax/summary", method: "POST", body: body)
        return response.data
    }
    
    // MARK: - Compliance
    
    func getComplianceItems() async throws -> [ComplianceItem] {
        let response: APIResponseWrapper<[ComplianceItem]> = try await request(endpoint: "/compliance/items", method: "GET")
        return response.data
    }
    
    // MARK: - Legal
    
    func getLegalDocuments() async throws -> [LegalDocument] {
        let response: APIResponseWrapper<[LegalDocument]> = try await request(endpoint: "/legal/documents", method: "GET")
        return response.data
    }
    
    // MARK: - Sync
    
    func getSyncStatus() async throws -> SyncStatus {
        throw APIError.notConfigured
    }
    
    func performSync() async throws {
        throw APIError.notConfigured
    }
    
    // MARK: - Bank Accounts
    
    func getBankAccounts() async throws -> [BankAccount] {
        let response: APIResponseWrapper<[BankAccount]> = try await request(endpoint: "/bank-accounts", method: "GET")
        return response.data
    }
    
    // MARK: - AI Agents
    
    func getAIAgents() async throws -> [AIAgent] {
        let response: APIResponseWrapper<[AIAgent]> = try await request(endpoint: "/ai-agents", method: "GET")
        return response.data
    }
    
    // MARK: - Generic Request
    
    private func request<T: Decodable>(endpoint: String, method: String = "GET", body: [String: Any?]? = nil) async throws -> T {
        guard let baseURL = baseURL else {
            throw APIError.notConfigured
        }
        
        // Ensure baseURL doesn't end with / to avoid double slashes
        let cleanBaseURL = baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let normalizedEndpoint = endpoint.hasPrefix("/") ? endpoint : "/\(endpoint)"
        
        guard let url = URL(string: "\(cleanBaseURL)\(normalizedEndpoint)") else {
            throw APIError.invalidURL
        }
        
        // Create cache key (only cache GET requests)
        let cacheKey = method == "GET" ? "\(method):\(url.absoluteString)" : nil
        
        // Check cache for GET requests
        if let key = cacheKey {
            let cachedResult: T? = requestQueue.sync {
                if let cached = requestCache[key],
                   Date().timeIntervalSince(cached.timestamp) < cacheTTL,
                   let cachedData = cached.data as? T {
                    return cachedData
                }
                return nil
            }
            if let cached = cachedResult {
                return cached
            }
        }
        
        // Check for pending request
        if let key = cacheKey, let pendingTask = pendingRequests[key] {
            // Wait for existing request
            do {
                if let result = try await pendingTask.value as? T {
                    return result
                }
            } catch {
                // If pending request failed, continue with new request
            }
        }
        
        // Perform request with retry logic
        return try await performRequestWithRetry(url: url, method: method, body: body, cacheKey: cacheKey)
    }
    
    private func performRequestWithRetry<T: Decodable>(url: URL, method: String, body: [String: Any?]?, cacheKey: String?) async throws -> T {
        let maxRetries = 3
        var lastError: Error?
        
        for attempt in 0..<maxRetries {
            do {
                var request = URLRequest(url: url)
                request.httpMethod = method
                request.setValue("application/json", forHTTPHeaderField: "Content-Type")
                request.timeoutInterval = 10.0 // 10 second timeout
                
                if let jwtToken = jwtToken {
                    request.setValue("Bearer \(jwtToken)", forHTTPHeaderField: "Authorization")
                }
                
                if let body = body {
                    let cleanBody = body.compactMapValues { value -> Any? in
                        if case Optional<Any>.some(let unwrapped) = value {
                            return unwrapped
                        }
                        return nil
                    }
                    let jsonData = try JSONSerialization.data(withJSONObject: cleanBody)
                    request.httpBody = jsonData
                }
                
                let (data, response) = try await session.data(for: request)
                
                guard let httpResponse = response as? HTTPURLResponse else {
                    print("❌ [API] Response is not HTTPURLResponse: \(type(of: response))")
                    throw APIError.invalidResponse
                }
                
                print("🌐 [API] HTTP Status: \(httpResponse.statusCode)")
                print("🌐 [API] Response headers: \(httpResponse.allHeaderFields)")
                print("🌐 [API] Response data size: \(data.count) bytes")
                
                guard (200...299).contains(httpResponse.statusCode) else {
                    if let responseString = String(data: data, encoding: .utf8) {
                        print("❌ [API] HTTP error response: \(responseString.prefix(500))")
                    }
                    // Don't retry on 4xx/5xx errors
                    if attempt == 0 {
                        print("❌ [API] HTTP error \(httpResponse.statusCode), not retrying")
                    }
                    throw APIError.httpError(httpResponse.statusCode)
                }
                
                // Try to decode as APIResponseWrapper first (for wrapped responses)
                let result: T
                if let wrapper = try? JSONDecoder().decode(APIResponseWrapper<T>.self, from: data) {
                    result = wrapper.data
                } else {
                    // Try direct decoding
                    result = try JSONDecoder().decode(T.self, from: data)
                }
                
                // Cache successful GET requests
                if let key = cacheKey {
                    requestQueue.sync {
                        requestCache[key] = (data: result, timestamp: Date())
                        pendingRequests.removeValue(forKey: key)
                    }
                }
                
                return result
                
            } catch let error as URLError {
                lastError = error
                
                print("❌ [API] URLError on attempt \(attempt + 1)/\(maxRetries):")
                print("   - URL: \(url.absoluteString)")
                print("   - Method: \(method)")
                print("   - Code: \(error.code.rawValue)")
                print("   - Description: \(error.localizedDescription)")
                print("   - Failure URL: \(error.failureURLString ?? "none")")
                print("   - User Info keys: \(error.userInfo.keys.joined(separator: ", "))")
                if let nwPath = error.userInfo["_NSURLErrorNWPathKey"] as? String {
                    print("   - NWPath: \(nwPath)")
                }
                if let underlying = error.userInfo[NSUnderlyingErrorKey] as? NSError {
                    print("   - Underlying error domain: \(underlying.domain)")
                    print("   - Underlying error code: \(underlying.code)")
                    if let underlyingNWPath = underlying.userInfo["_NSURLErrorNWPathKey"] as? String {
                        print("   - Underlying NWPath: \(underlyingNWPath)")
                    }
                }
                
                // Only retry on network errors, not on HTTP errors
                let shouldRetry = error.code == .notConnectedToInternet ||
                                 error.code == .networkConnectionLost ||
                                 error.code == .timedOut ||
                                 error.code == .cannotConnectToHost ||
                                 error.code == .dnsLookupFailed ||
                                 error.code == .cannotFindHost
                
                print("   - Should retry: \(shouldRetry)")
                
                if !shouldRetry || attempt == maxRetries - 1 {
                    print("❌ [API] Not retrying (shouldRetry=\(shouldRetry), attempt=\(attempt + 1)/\(maxRetries))")
                    throw APIError.networkError(error)
                }
                
                // Exponential backoff: 1s, 2s, 4s
                let delay = pow(2.0, Double(attempt))
                print("⏳ [API] Waiting \(String(format: "%.2f", delay))s before retry...")
                try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
                
            } catch {
                lastError = error
                print("❌ [API] Non-URLError on attempt \(attempt + 1)/\(maxRetries):")
                print("   - Type: \(type(of: error))")
                print("   - Description: \(error.localizedDescription)")
                print("   - Full error: \(error)")
                
                // Don't retry on decoding errors or other non-network errors
                if attempt == 0 && error is DecodingError {
                    print("❌ [API] Decoding error, not retrying")
                }
                throw error
            }
        }
        
        // All retries failed
        print("❌ [API] All \(maxRetries) retry attempts failed")
        if let lastError = lastError {
            print("❌ [API] Final error: \(lastError)")
        }
        throw lastError ?? APIError.unknown
    }
}

// MARK: - Response Wrappers

struct APIResponseWrapper<T: Decodable>: Decodable {
    let data: T
}

struct PaginatedResponse<T: Codable>: Codable {
    let data: [T]
    let meta: PaginationMeta?
}

struct PaginationMeta: Codable {
    let total: Int?
    let page: Int?
    let limit: Int?
    let totalPages: Int?
    let hasNext: Bool?
    let hasPrev: Bool?
}

struct EmptyResponse: Codable {}

// MARK: - Basic Models

struct HealthResponse: Codable {
    let status: String
    let database: String?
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

struct Employee: Codable, Identifiable {
    let id: String
    let name: String?
    let email: String?
    let phone: String?
    let role: String?
    let isActive: Bool?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case name
        case email
        case phone
        case role
        case isActive = "is_active"
        case createdAt = "created_at"
    }
}

// MARK: - Error Handling

struct APIErrorResponse: Codable {
    let message: String?
    let error: ErrorDetail?
    
    struct ErrorDetail: Codable {
        let code: String?
        let message: String?
    }
}

enum APIError: LocalizedError {
    case notConfigured
    case invalidURL
    case invalidResponse
    case httpError(Int)
    case serverError(String)
    case decodingError(Error)
    case networkError(URLError)
    case unknown
    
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
        case .networkError(let error):
            return "Network error: \(error.localizedDescription)"
        case .unknown:
            return "Unknown error"
        }
    }
    
    var friendlyMessage: String {
        switch self {
        case .notConfigured:
            return "API service not configured. Please check your settings."
        case .invalidURL:
            return "Invalid URL. Please check your API base URL."
        case .networkError(let error):
            if error.code == .notConnectedToInternet || error.code == .networkConnectionLost {
                return "No internet connection. Please check your network settings."
            } else if error.code == .cannotConnectToHost {
                return "Cannot connect to server. Please check the server address and ensure it's running."
            } else {
                return "Network error: \(error.localizedDescription)"
            }
        case .unknown:
            return "An unknown error occurred. Please try again."
        case .invalidResponse:
            return "Invalid response from server."
        case .httpError(let code):
            if (500...599).contains(code) {
                return "Server error. Please try again later or contact support. This is a server error (5xx). The database may need to be synced."
            } else if (400...499).contains(code) {
                return "Client error (\(code)). Please check your request."
            }
            return "HTTP error: \(code)"
        case .serverError(let message):
            return message
        case .decodingError(let error):
            return "Failed to parse server response: \(error.localizedDescription)"
        }
    }
    
    var isServerError: Bool {
        switch self {
        case .httpError(let code):
            return (500...599).contains(code)
        case .serverError:
            return true
        case .networkError:
            return false // Network errors are not server errors
        default:
            return false
        }
    }
}

// MARK: - Additional Models

struct Invoice: Codable, Identifiable {
    let id: String
    let invoiceNumber: String?
    let customerName: String?
    let total: Double?
    let status: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case invoiceNumber = "invoice_number"
        case customerName = "customer_name"
        case total
        case status
        case createdAt = "created_at"
    }
}

struct Quote: Codable, Identifiable {
    let id: String
    let quoteNumber: String?
    let customerName: String?
    let total: Double?
    let status: String?
    let validUntil: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case quoteNumber = "quote_number"
        case customerName = "customer_name"
        case total
        case status
        case validUntil = "valid_until"
        case createdAt = "created_at"
    }
}

struct Part: Codable, Identifiable {
    let id: String
    let name: String?
    let partNumber: String?
    let description: String?
    let quantityOnHand: Int?
    let unitCost: Double?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case name
        case partNumber = "part_number"
        case description
        case quantityOnHand = "quantity_on_hand"
        case unitCost = "unit_cost"
        case createdAt = "created_at"
    }
}

struct TimeCard: Codable, Identifiable {
    let id: String
    let employeeId: String?
    let date: String?
    let hours: Double?
    let status: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case employeeId = "employee_id"
        case date
        case hours
        case status
        case createdAt = "created_at"
    }
}

struct Payment: Codable, Identifiable {
    let id: String
    let amount: Double?
    let invoiceNumber: String?
    let customerName: String?
    let paymentMethod: String?
    let paymentDate: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case amount
        case invoiceNumber = "invoice_number"
        case customerName = "customer_name"
        case paymentMethod = "payment_method"
        case paymentDate = "payment_date"
        case createdAt = "created_at"
    }
}

struct ReportData: Codable {
    let total: Double?
    let summary: String?
    let data: [String: AnyCodable]?
}

struct AnyCodable: Codable {
    let value: Any
    
    init(_ value: Any) {
        self.value = value
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let bool = try? container.decode(Bool.self) {
            value = bool
        } else if let int = try? container.decode(Int.self) {
            value = int
        } else if let double = try? container.decode(Double.self) {
            value = double
        } else if let string = try? container.decode(String.self) {
            value = string
        } else {
            value = try container.decode([String: AnyCodable].self)
        }
    }
    
    func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        if let bool = value as? Bool {
            try container.encode(bool)
        } else if let int = value as? Int {
            try container.encode(int)
        } else if let double = value as? Double {
            try container.encode(double)
        } else if let string = value as? String {
            try container.encode(string)
        } else {
            try container.encode(value as! [String: AnyCodable])
        }
    }
}

struct Schedule: Codable, Identifiable {
    let id: String
    let jobTitle: String?
    let employeeName: String?
    let scheduledTime: String?
    let status: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case jobTitle = "job_title"
        case employeeName = "employee_name"
        case scheduledTime = "scheduled_time"
        case status
    }
}

struct Email: Codable, Identifiable {
    let id: String
    let subject: String?
    let from: String?
    let to: String?
    let body: String?
    let date: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case subject
        case from
        case to
        case body
        case date
    }
}

struct BookkeepingEntry: Codable, Identifiable {
    let id: String
    let description: String?
    let amount: Double?
    let category: String?
    let date: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case description
        case amount
        case category
        case date
    }
}

struct TaxSummary: Codable {
    let totalTax: Double?
    let totalIncome: Double?
    let totalDeductions: Double?
    
    enum CodingKeys: String, CodingKey {
        case totalTax = "total_tax"
        case totalIncome = "total_income"
        case totalDeductions = "total_deductions"
    }
}

struct ComplianceItem: Codable, Identifiable {
    let id: String
    let type: String?
    let entityName: String?
    let identifier: String?
    let expiresOn: String?
    let notes: String?
    let createdAt: String?
    let updatedAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case type
        case entityName = "entity_name"
        case identifier
        case expiresOn = "expires_on"
        case notes
        case createdAt = "created_at"
        case updatedAt = "updated_at"
    }
    
    // Computed properties for backwards compatibility with view
    var name: String? {
        return entityName ?? type
    }
    
    var dueDate: String? {
        return expiresOn
    }
    
    var description: String? {
        return notes
    }
    
    // Computed status based on expiration date
    var status: String? {
        guard let expiresOn = expiresOn else { return nil }
        let formatter = ISO8601DateFormatter()
        guard let expirationDate = formatter.date(from: expiresOn) else { return nil }
        
        let now = Date()
        let daysUntilExpiration = Calendar.current.dateComponents([.day], from: now, to: expirationDate).day ?? 0
        
        if daysUntilExpiration < 0 {
            return "Overdue"
        } else if daysUntilExpiration <= 30 {
            return "Expiring Soon"
        } else if daysUntilExpiration <= 60 {
            return "Warning"
        } else {
            return "Compliant"
        }
    }
}

struct LegalDocument: Codable, Identifiable {
    let id: String
    let title: String?
    let type: String?
    let content: String?
    let date: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case title
        case type
        case content
        case date
    }
}

struct SyncStatus: Codable {
    let status: String?
    let lastSync: String?
    
    enum CodingKeys: String, CodingKey {
        case status
        case lastSync = "last_sync"
    }
}

struct BankAccount: Codable, Identifiable {
    let id: String
    let employeeId: String?
    let bankName: String?
    let accountNumber: String?
    let routingNumber: String?
    let accountType: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case employeeId = "employee_id"
        case bankName = "bank_name"
        case accountNumber = "account_number"
        case routingNumber = "routing_number"
        case accountType = "account_type"
    }
}

struct AIAgent: Codable, Identifiable {
    let id: String
    let name: String?
    let description: String?
    let model: String?
    let defaultModel: String?
    let status: String?
    let enabled: Bool?
    
    enum CodingKeys: String, CodingKey {
        case id
        case name
        case description
        case model
        case defaultModel = "default_model"
        case status
        case enabled
    }
}

struct SystemHealth: Codable {
    let status: String?
    let overall: String?
    let database: DatabaseHealth?
    let timestamp: String?
    let uptime: Double?
    let memory: MemoryHealth?
    let endpoints: [EndpointHealth]?  // Backend returns array, not dictionary
    let cpu: CPUHealth?
}

struct DatabaseHealth: Codable {
    let status: String?
    let responseTime: Double?
}

struct MemoryHealth: Codable {
    let used: Double?
    let total: Double?
    let percentage: Double?
}

struct CPUHealth: Codable {
    let usage: Double?
    let cores: Int?
}

struct EndpointHealth: Codable, Identifiable {
    let id: String
    let path: String?
    let method: String?
    let status: String?
    let requestCount: Int?
    let responseTime: Double?  // Backend uses "responseTime", not "avgResponseTime"
    let errorRate: Double?
    let successRate: Double?
    let lastChecked: String?
    let lastError: String?
    
    enum CodingKeys: String, CodingKey {
        case path
        case method
        case status
        case requestCount = "request_count"
        case responseTime = "response_time"
        case errorRate = "error_rate"
        case successRate = "success_rate"
        case lastChecked = "last_checked"
        case lastError = "last_error"
    }
    
    // Custom initializer to generate id from path and method
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        path = try container.decodeIfPresent(String.self, forKey: .path)
        method = try container.decodeIfPresent(String.self, forKey: .method)
        status = try container.decodeIfPresent(String.self, forKey: .status)
        requestCount = try container.decodeIfPresent(Int.self, forKey: .requestCount)
        responseTime = try container.decodeIfPresent(Double.self, forKey: .responseTime)
        errorRate = try container.decodeIfPresent(Double.self, forKey: .errorRate)
        successRate = try container.decodeIfPresent(Double.self, forKey: .successRate)
        lastChecked = try container.decodeIfPresent(String.self, forKey: .lastChecked)
        lastError = try container.decodeIfPresent(String.self, forKey: .lastError)
        
        // Generate id from method and path
        id = "\(method ?? "GET"):\(path ?? "")"
    }
    
    // Computed property for backwards compatibility
    var avgResponseTime: Double? {
        return responseTime
    }
    
    var averageResponseTime: Double? {
        return responseTime
    }
}

struct EndpointHealthResponse: Codable {
    let data: [EndpointHealth]?
    let summary: HealthSummary?
    
    var endpoints: [EndpointHealth]? {
        return data
    }
}

struct HealthSummary: Codable {
    let total: Int?
    let healthy: Int?
    let degraded: Int?
    let down: Int?
}

// MARK: - Payroll Models

struct PayrollRun: Codable, Identifiable {
    let id: String
    let periodStart: String?
    let periodEnd: String?
    let payDate: String?
    let status: String?
    let totalAmount: Double?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case periodStart = "period_start"
        case periodEnd = "period_end"
        case payDate = "pay_date"
        case status
        case totalAmount = "total_amount"
        case createdAt = "created_at"
    }
}

struct PayrollRunDetails: Codable {
    let id: String
    let entries: [PayrollEntry]?
    let periodStart: String?
    let periodEnd: String?
    let payDate: String?
    let status: String?
    let totalAmount: Double?
    
    enum CodingKeys: String, CodingKey {
        case id
        case entries
        case periodStart = "period_start"
        case periodEnd = "period_end"
        case payDate = "pay_date"
        case status
        case totalAmount = "total_amount"
    }
}

struct PayrollEntry: Codable, Identifiable {
    let id: String
    let employeeName: String?
    let grossPay: Double?
    let netPay: Double?
    let deductions: Double?
    
    enum CodingKeys: String, CodingKey {
        case id
        case employeeName = "employee_name"
        case grossPay = "gross_pay"
        case netPay = "net_pay"
        case deductions
    }
}

struct PayrollRunsResponse: Codable {
    let runs: [PayrollRun]
    let total: Int?
    let limit: Int?
    let offset: Int?
}

