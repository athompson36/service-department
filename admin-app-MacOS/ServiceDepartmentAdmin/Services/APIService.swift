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
    
    func updateJob(id: String, data: [String: Any?]) async throws -> Job {
        let response: APIResponseWrapper<Job> = try await request(endpoint: "/jobs/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteJob(id: String) async throws {
        _ = try await request(endpoint: "/jobs/\(id)", method: "DELETE", body: nil) as EmptyResponse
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
    
    func updateCustomer(id: String, data: [String: Any?]) async throws -> Customer {
        let response: APIResponseWrapper<Customer> = try await request(endpoint: "/customers/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteCustomer(id: String) async throws {
        _ = try await request(endpoint: "/customers/\(id)", method: "DELETE", body: nil) as EmptyResponse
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
    
    func updateEmployee(id: String, data: [String: Any?]) async throws -> Employee {
        let response: APIResponseWrapper<Employee> = try await request(endpoint: "/employees/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteEmployee(id: String) async throws {
        _ = try await request(endpoint: "/employees/\(id)", method: "DELETE", body: nil) as EmptyResponse
    }
    
    // MARK: - Invoices
    
    func getInvoices() async throws -> [Invoice] {
        let response: PaginatedResponse<Invoice> = try await request(endpoint: "/invoices", method: "GET")
        return response.data
    }
    
    func getInvoice(id: String) async throws -> Invoice {
        let response: APIResponseWrapper<Invoice> = try await request(endpoint: "/invoices/\(id)", method: "GET")
        return response.data
    }
    
    func createInvoice(data: [String: Any?]) async throws -> Invoice {
        let response: APIResponseWrapper<Invoice> = try await request(endpoint: "/invoices", method: "POST", body: data)
        return response.data
    }
    
    func updateInvoice(id: String, data: [String: Any?]) async throws -> Invoice {
        let response: APIResponseWrapper<Invoice> = try await request(endpoint: "/invoices/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteInvoice(id: String) async throws {
        _ = try await request(endpoint: "/invoices/\(id)", method: "DELETE", body: nil) as EmptyResponse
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
    
    func updateQuote(id: String, data: [String: Any?]) async throws -> Quote {
        let response: APIResponseWrapper<Quote> = try await request(endpoint: "/quotes/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteQuote(id: String) async throws {
        _ = try await request(endpoint: "/quotes/\(id)", method: "DELETE", body: nil) as EmptyResponse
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
    
    func updatePart(id: String, data: [String: Any?]) async throws -> Part {
        let response: APIResponseWrapper<Part> = try await request(endpoint: "/parts/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deletePart(id: String) async throws {
        _ = try await request(endpoint: "/parts/\(id)", method: "DELETE", body: nil) as EmptyResponse
    }
    
    // MARK: - Suppliers
    
    func getSuppliers() async throws -> [Supplier] {
        let response: APIResponseWrapper<[Supplier]> = try await request(endpoint: "/suppliers", method: "GET")
        return response.data
    }
    
    func getSupplier(id: String) async throws -> Supplier {
        let response: APIResponseWrapper<Supplier> = try await request(endpoint: "/suppliers/\(id)", method: "GET")
        return response.data
    }
    
    func createSupplier(data: [String: Any?]) async throws -> Supplier {
        let response: APIResponseWrapper<Supplier> = try await request(endpoint: "/suppliers", method: "POST", body: data)
        return response.data
    }
    
    func updateSupplier(id: String, data: [String: Any?]) async throws -> Supplier {
        let response: APIResponseWrapper<Supplier> = try await request(endpoint: "/suppliers/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteSupplier(id: String) async throws {
        _ = try await request(endpoint: "/suppliers/\(id)", method: "DELETE", body: nil) as EmptyResponse
    }
    
    // MARK: - Vendor Material Import
    
    func importVendorMaterialList(
        fileData: Data,
        fileName: String,
        supplierId: String,
        skipHeader: Bool = false,
        delimiter: String = ",",
        sheetName: String? = nil,
        autoResolveClarifications: Bool = false
    ) async throws -> VendorImportResult {
        guard let baseURL = baseURL else {
            throw APIError.notConfigured
        }
        
        guard let jwtToken = jwtToken else {
            throw APIError.notConfigured
        }
        
        let cleanBaseURL = baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let urlString = "\(cleanBaseURL)/vendor-material-import/import"
        
        guard let url = URL(string: urlString) else {
            throw APIError.invalidURL
        }
        
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("Bearer \(jwtToken)", forHTTPHeaderField: "Authorization")
        
        // Create multipart form data
        let boundary = UUID().uuidString
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
        
        var body = Data()
        
        // Add file
        body.append("--\(boundary)\r\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\"file\"; filename=\"\(fileName)\"\r\n".data(using: .utf8)!)
        body.append("Content-Type: application/octet-stream\r\n\r\n".data(using: .utf8)!)
        body.append(fileData)
        body.append("\r\n".data(using: .utf8)!)
        
        // Add supplierId
        body.append("--\(boundary)\r\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\"supplierId\"\r\n\r\n".data(using: .utf8)!)
        body.append(supplierId.data(using: .utf8)!)
        body.append("\r\n".data(using: .utf8)!)
        
        // Add skipHeader
        body.append("--\(boundary)\r\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\"skipHeader\"\r\n\r\n".data(using: .utf8)!)
        body.append((skipHeader ? "true" : "false").data(using: .utf8)!)
        body.append("\r\n".data(using: .utf8)!)
        
        // Add delimiter
        body.append("--\(boundary)\r\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\"delimiter\"\r\n\r\n".data(using: .utf8)!)
        body.append(delimiter.data(using: .utf8)!)
        body.append("\r\n".data(using: .utf8)!)
        
        // Add autoResolveClarifications
        body.append("--\(boundary)\r\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\"autoResolveClarifications\"\r\n\r\n".data(using: .utf8)!)
        body.append((autoResolveClarifications ? "true" : "false").data(using: .utf8)!)
        body.append("\r\n".data(using: .utf8)!)
        
        // Add sheetName if provided
        if let sheetName = sheetName {
            body.append("--\(boundary)\r\n".data(using: .utf8)!)
            body.append("Content-Disposition: form-data; name=\"sheetName\"\r\n\r\n".data(using: .utf8)!)
            body.append(sheetName.data(using: .utf8)!)
            body.append("\r\n".data(using: .utf8)!)
        }
        
        // Close boundary
        body.append("--\(boundary)--\r\n".data(using: .utf8)!)
        
        request.httpBody = body
        
        let (data, response) = try await session.data(for: request)
        
        guard let httpResponse = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }
        
        guard (200...299).contains(httpResponse.statusCode) else {
            if let errorString = String(data: data, encoding: .utf8) {
                print("❌ [API] Vendor import error: \(errorString)")
            }
            throw APIError.httpError(httpResponse.statusCode)
        }
        
        let result: APIResponseWrapper<VendorImportResult> = try JSONDecoder().decode(APIResponseWrapper<VendorImportResult>.self, from: data)
        return result.data
    }
    
    func resolveClarifications(clarifications: [ClarificationRequest], mappings: [String: String]) async throws {
        guard let baseURL = baseURL else {
            throw APIError.notConfigured
        }
        
        let cleanBaseURL = baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let urlString = "\(cleanBaseURL)/vendor-material-import/resolve-clarifications"
        
        guard let url = URL(string: urlString) else {
            throw APIError.invalidURL
        }
        
        let body: [String: Any] = [
            "clarifications": clarifications.map { [
                "column": $0.column,
                "issue": $0.issue,
                "sampleValues": $0.sampleValues,
                "suggestedMappings": $0.suggestedMappings.map { [
                    "field": $0.field,
                    "confidence": $0.confidence,
                    "reasoning": $0.reasoning
                ]}
            ]},
            "mappings": mappings
        ]
        
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        
        if let jwtToken = jwtToken {
            request.setValue("Bearer \(jwtToken)", forHTTPHeaderField: "Authorization")
        }
        
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        
        let (_, response) = try await session.data(for: request)
        
        guard let httpResponse = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }
        
        guard (200...299).contains(httpResponse.statusCode) else {
            throw APIError.httpError(httpResponse.statusCode)
        }
    }
    
    // MARK: - Time Cards
    
    func getTimeCards(employeeId: String, startDate: String, endDate: String) async throws -> [TimeCard] {
        let params = "startDate=\(startDate)&endDate=\(endDate)"
        let response: APIResponseWrapper<[TimeCard]> = try await request(endpoint: "/employees/\(employeeId)/time-cards?\(params)", method: "GET")
        return response.data
    }
    
    func getAllTimeCards(startDate: String, endDate: String) async throws -> [TimeCard] {
        let params = "startDate=\(startDate)&endDate=\(endDate)"
        let response: APIResponseWrapper<[TimeCard]> = try await request(endpoint: "/time-cards?\(params)", method: "GET")
        return response.data
    }
    
    func createTimeCard(data: [String: Any?]) async throws -> TimeCard {
        let response: APIResponseWrapper<TimeCard> = try await request(endpoint: "/time-cards", method: "POST", body: data)
        return response.data
    }
    
    func updateTimeCard(id: String, data: [String: Any?]) async throws -> TimeCard {
        let response: APIResponseWrapper<TimeCard> = try await request(endpoint: "/time-cards/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteTimeCard(id: String) async throws {
        _ = try await request(endpoint: "/time-cards/\(id)", method: "DELETE", body: nil) as EmptyResponse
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
    
    func getPayment(id: String) async throws -> Payment {
        let response: APIResponseWrapper<Payment> = try await request(endpoint: "/payments/\(id)", method: "GET")
        return response.data
    }
    
    func createPayment(data: [String: Any?]) async throws -> Payment {
        let response: APIResponseWrapper<Payment> = try await request(endpoint: "/payments", method: "POST", body: data)
        return response.data
    }
    
    func updatePayment(id: String, data: [String: Any?]) async throws -> Payment {
        let response: APIResponseWrapper<Payment> = try await request(endpoint: "/payments/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deletePayment(id: String) async throws {
        _ = try await request(endpoint: "/payments/\(id)", method: "DELETE", body: nil) as EmptyResponse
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
    
    func createSchedule(data: [String: Any?]) async throws -> Schedule {
        let response: APIResponseWrapper<Schedule> = try await request(endpoint: "/scheduling", method: "POST", body: data)
        return response.data
    }
    
    func updateSchedule(id: String, data: [String: Any?]) async throws -> Schedule {
        let response: APIResponseWrapper<Schedule> = try await request(endpoint: "/scheduling/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteSchedule(id: String) async throws {
        _ = try await request(endpoint: "/scheduling/\(id)", method: "DELETE", body: nil) as EmptyResponse
    }
    
    // MARK: - Emails
    
    func getEmails(folder: String) async throws -> [Email] {
        let params = folder.isEmpty ? "" : "?folder=\(folder)"
        let response: APIResponseWrapper<[Email]> = try await request(endpoint: "/emails\(params)", method: "GET")
        return response.data
    }
    
    // MARK: - Bookkeeping
    
    func getBookkeepingPayrollSummary(startDate: String, endDate: String) async throws -> BookkeepingPayrollSummary {
        let params = "startDate=\(startDate)&endDate=\(endDate)"
        return try await request(endpoint: "/bookkeeping/payroll-summary?\(params)", method: "GET")
    }
    
    func categorizeTransaction(description: String, amount: Double, type: String, date: String) async throws -> TransactionCategory {
        let body: [String: Any?] = [
            "description": description,
            "amount": amount,
            "type": type,
            "date": date
        ]
        struct Response: Decodable {
            let success: Bool
            let data: TransactionCategory
        }
        let response: Response = try await request(endpoint: "/bookkeeping/categorize", method: "POST", body: body)
        return response.data
    }
    
    func reconcileTransactions(startDate: String, endDate: String) async throws -> ReconciliationResult {
        let body: [String: Any?] = [
            "startDate": startDate,
            "endDate": endDate
        ]
        struct Response: Decodable {
            let success: Bool
            let data: ReconciliationResult
        }
        let response: Response = try await request(endpoint: "/bookkeeping/reconcile", method: "POST", body: body)
        return response.data
    }
    
    func generateBookkeepingReport(startDate: String, endDate: String, reportType: String) async throws -> BookkeepingReport {
        let body: [String: Any?] = [
            "startDate": startDate,
            "endDate": endDate,
            "reportType": reportType
        ]
        struct Response: Decodable {
            let success: Bool
            let data: BookkeepingReport
        }
        let response: Response = try await request(endpoint: "/bookkeeping/report", method: "POST", body: body)
        return response.data
    }
    
    func getBookkeepingTrends(months: Int = 12) async throws -> BookkeepingTrends {
        let params = "months=\(months)"
        struct Response: Decodable {
            let success: Bool
            let data: BookkeepingTrends
        }
        let response: Response = try await request(endpoint: "/bookkeeping/trends?\(params)", method: "GET")
        return response.data
    }
    
    // Legacy methods for backward compatibility
    func getBookkeepingEntries(startDate: String, endDate: String) async throws -> [BookkeepingEntry] {
        // Use payroll summary and convert to entries format
        let summary = try await getBookkeepingPayrollSummary(startDate: startDate, endDate: endDate)
        // Convert payroll runs to entries
        var entries: [BookkeepingEntry] = []
        for run in summary.runs ?? [] {
            entries.append(BookkeepingEntry(
                id: run.id,
                description: "Payroll Run #\(run.runNumber ?? "")",
                amount: run.totalNet,
                category: "Payroll",
                date: run.payDate
            ))
        }
        return entries
    }
    
    func createBookkeepingEntry(data: [String: Any?]) async throws -> BookkeepingEntry {
        // Use categorize endpoint to create a categorized entry
        guard let description = data["description"] as? String,
              let amount = data["amount"] as? Double else {
            throw APIError.invalidURL
        }
        let type = (data["type"] as? String) ?? "expense"
        let date = (data["date"] as? String) ?? ISO8601DateFormatter().string(from: Date())
        
        let category = try await categorizeTransaction(
            description: description,
            amount: amount,
            type: type,
            date: date
        )
        
        return BookkeepingEntry(
            id: UUID().uuidString,
            description: description,
            amount: amount,
            category: category.category,
            date: date
        )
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
    
    func createComplianceItem(data: [String: Any?]) async throws -> ComplianceItem {
        let response: APIResponseWrapper<ComplianceItem> = try await request(endpoint: "/compliance/items", method: "POST", body: data)
        return response.data
    }
    
    func updateComplianceItem(id: String, data: [String: Any?]) async throws -> ComplianceItem {
        let response: APIResponseWrapper<ComplianceItem> = try await request(endpoint: "/compliance/items/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteComplianceItem(id: String) async throws {
        _ = try await request(endpoint: "/compliance/items/\(id)", method: "DELETE", body: nil) as EmptyResponse
    }
    
    // MARK: - Legal
    
    func getLegalDocuments() async throws -> [LegalDocument] {
        let response: APIResponseWrapper<[LegalDocument]> = try await request(endpoint: "/legal/documents", method: "GET")
        return response.data
    }
    
    func createLegalDocument(data: [String: Any?]) async throws -> LegalDocument {
        let response: APIResponseWrapper<LegalDocument> = try await request(endpoint: "/legal/documents", method: "POST", body: data)
        return response.data
    }
    
    func updateLegalDocument(id: String, data: [String: Any?]) async throws -> LegalDocument {
        let response: APIResponseWrapper<LegalDocument> = try await request(endpoint: "/legal/documents/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteLegalDocument(id: String) async throws {
        _ = try await request(endpoint: "/legal/documents/\(id)", method: "DELETE", body: nil) as EmptyResponse
    }
    
    // MARK: - Sync
    
    func getSyncStatus() async throws -> SyncStatus {
        struct Response: Decodable {
            let data: SyncStatus
        }
        let response: Response = try await request(endpoint: "/sync/status", method: "GET")
        return response.data
    }
    
    func performSync() async throws {
        struct Response: Decodable {
            let success: Bool
            let message: String?
        }
        _ = try await request(endpoint: "/sync", method: "POST", body: nil) as Response
    }
    
    // MARK: - Bank Accounts
    
    func getBankAccounts() async throws -> [BankAccount] {
        let response: APIResponseWrapper<[BankAccount]> = try await request(endpoint: "/bank-accounts", method: "GET")
        return response.data
    }
    
    func createBankAccount(data: [String: Any?]) async throws -> BankAccount {
        let response: APIResponseWrapper<BankAccount> = try await request(endpoint: "/bank-accounts", method: "POST", body: data)
        return response.data
    }
    
    func updateBankAccount(id: String, data: [String: Any?]) async throws -> BankAccount {
        let response: APIResponseWrapper<BankAccount> = try await request(endpoint: "/bank-accounts/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteBankAccount(id: String) async throws {
        _ = try await request(endpoint: "/bank-accounts/\(id)", method: "DELETE", body: nil) as EmptyResponse
    }
    
    // MARK: - AI Agents
    
    func getAIAgents() async throws -> [AIAgent] {
        let response: APIResponseWrapper<[AIAgent]> = try await request(endpoint: "/ai-agents", method: "GET")
        return response.data
    }
    
    func createAIAgent(data: [String: Any?]) async throws -> AIAgent {
        let response: APIResponseWrapper<AIAgent> = try await request(endpoint: "/ai-agents", method: "POST", body: data)
        return response.data
    }
    
    func updateAIAgent(id: String, data: [String: Any?]) async throws -> AIAgent {
        let response: APIResponseWrapper<AIAgent> = try await request(endpoint: "/ai-agents/\(id)", method: "PUT", body: data)
        return response.data
    }
    
    func deleteAIAgent(id: String) async throws {
        _ = try await request(endpoint: "/ai-agents/\(id)", method: "DELETE", body: nil) as EmptyResponse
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
    let employeeId: String?
    let hireDate: String?
    let terminationDate: String?
    let hourlyRate: Double?
    let salary: Double?
    let payType: String?
    let addressLine1: String?
    let addressLine2: String?
    let city: String?
    let state: String?
    let postalCode: String?
    let emergencyContactName: String?
    let emergencyContactPhone: String?
    let quickbooksEmployeeId: String?
    let quickbooksSyncStatus: String?
    let lastLoginAt: String?
    let createdAt: String?
    let updatedAt: String?
    
    // Related data
    let apiKey: EmployeeAPIKey?
    let licenses: [EmployeeLicense]?
    let jobAssignments: [JobAssignment]?
    let timeCardsCount: Int?
    let jobAssignmentsCount: Int?
    
    enum CodingKeys: String, CodingKey {
        case id
        case name
        case email
        case phone
        case role
        case isActive = "is_active"
        case employeeId = "employee_id"
        case hireDate = "hire_date"
        case terminationDate = "termination_date"
        case hourlyRate = "hourly_rate"
        case salary
        case payType = "pay_type"
        case addressLine1 = "address_line1"
        case addressLine2 = "address_line2"
        case city
        case state
        case postalCode = "postal_code"
        case emergencyContactName = "emergency_contact_name"
        case emergencyContactPhone = "emergency_contact_phone"
        case quickbooksEmployeeId = "quickbooks_employee_id"
        case quickbooksSyncStatus = "quickbooks_sync_status"
        case lastLoginAt = "last_login_at"
        case createdAt = "created_at"
        case updatedAt = "updated_at"
        case apiKey
        case licenses
        case jobAssignments
        case timeCardsCount = "_count"
    }
    
    // Handle nested _count structure
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(String.self, forKey: .id)
        name = try container.decodeIfPresent(String.self, forKey: .name)
        email = try container.decodeIfPresent(String.self, forKey: .email)
        phone = try container.decodeIfPresent(String.self, forKey: .phone)
        role = try container.decodeIfPresent(String.self, forKey: .role)
        isActive = try container.decodeIfPresent(Bool.self, forKey: .isActive)
        employeeId = try container.decodeIfPresent(String.self, forKey: .employeeId)
        hireDate = try container.decodeIfPresent(String.self, forKey: .hireDate)
        terminationDate = try container.decodeIfPresent(String.self, forKey: .terminationDate)
        // Handle Decimal values that might come as String or Double
        if let rateValue = try? container.decodeIfPresent(Double.self, forKey: .hourlyRate) {
            hourlyRate = rateValue
        } else if let rateString = try? container.decodeIfPresent(String.self, forKey: .hourlyRate), let rateValue = Double(rateString) {
            hourlyRate = rateValue
        } else {
            hourlyRate = nil
        }
        
        if let salValue = try? container.decodeIfPresent(Double.self, forKey: .salary) {
            salary = salValue
        } else if let salString = try? container.decodeIfPresent(String.self, forKey: .salary), let salValue = Double(salString) {
            salary = salValue
        } else {
            salary = nil
        }
        payType = try container.decodeIfPresent(String.self, forKey: .payType)
        addressLine1 = try container.decodeIfPresent(String.self, forKey: .addressLine1)
        addressLine2 = try container.decodeIfPresent(String.self, forKey: .addressLine2)
        city = try container.decodeIfPresent(String.self, forKey: .city)
        state = try container.decodeIfPresent(String.self, forKey: .state)
        postalCode = try container.decodeIfPresent(String.self, forKey: .postalCode)
        emergencyContactName = try container.decodeIfPresent(String.self, forKey: .emergencyContactName)
        emergencyContactPhone = try container.decodeIfPresent(String.self, forKey: .emergencyContactPhone)
        quickbooksEmployeeId = try container.decodeIfPresent(String.self, forKey: .quickbooksEmployeeId)
        quickbooksSyncStatus = try container.decodeIfPresent(String.self, forKey: .quickbooksSyncStatus)
        lastLoginAt = try container.decodeIfPresent(String.self, forKey: .lastLoginAt)
        createdAt = try container.decodeIfPresent(String.self, forKey: .createdAt)
        updatedAt = try container.decodeIfPresent(String.self, forKey: .updatedAt)
        apiKey = try container.decodeIfPresent(EmployeeAPIKey.self, forKey: .apiKey)
        licenses = try container.decodeIfPresent([EmployeeLicense].self, forKey: .licenses)
        jobAssignments = try container.decodeIfPresent([JobAssignment].self, forKey: .jobAssignments)
        
        // Handle _count nested structure
        struct CountKeys: CodingKey {
            var stringValue: String
            var intValue: Int?
            init?(stringValue: String) {
                self.stringValue = stringValue
            }
            init?(intValue: Int) {
                return nil
            }
        }
        
        if let countContainer = try? container.nestedContainer(keyedBy: CountKeys.self, forKey: .timeCardsCount) {
            timeCardsCount = try? countContainer.decodeIfPresent(Int.self, forKey: CountKeys(stringValue: "timeCards")!)
            jobAssignmentsCount = try? countContainer.decodeIfPresent(Int.self, forKey: CountKeys(stringValue: "jobAssignments")!)
        } else {
            timeCardsCount = nil
            jobAssignmentsCount = nil
        }
    }
}

struct EmployeeAPIKey: Codable {
    let id: String
    let name: String?
    let lastUsedAt: String?
    let isActive: Bool?
    
    enum CodingKeys: String, CodingKey {
        case id
        case name
        case lastUsedAt = "last_used_at"
        case isActive = "is_active"
    }
}

struct EmployeeLicense: Codable, Identifiable {
    let id: String
    let type: String?
    let number: String?
    let expirationDate: String?
    let isActive: Bool?
    
    enum CodingKeys: String, CodingKey {
        case id
        case type
        case number
        case expirationDate = "expiration_date"
        case isActive = "is_active"
    }
}

struct JobAssignment: Codable, Identifiable {
    let id: String
    let job: JobAssignmentJob?
    let assignedAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case job
        case assignedAt = "assigned_at"
    }
}

struct JobAssignmentJob: Codable {
    let id: String
    let jobNumber: String?
    let status: String?
    let customer: JobAssignmentCustomer?
    
    enum CodingKeys: String, CodingKey {
        case id
        case jobNumber = "job_number"
        case status
        case customer
    }
}

struct JobAssignmentCustomer: Codable {
    let id: String
    let name: String?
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
    let customerId: String?
    let customerName: String?
    let jobId: String?
    let total: Double?
    let status: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case invoiceNumber = "invoice_number"
        case customerId = "customer_id"
        case customerName = "customer_name"
        case jobId = "job_id"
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

struct Supplier: Codable, Identifiable {
    let id: String
    let name: String
    let contactEmail: String?
    let contactPhone: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case name
        case contactEmail = "contact_email"
        case contactPhone = "contact_phone"
        case createdAt = "created_at"
    }
}

struct VendorImportResult: Codable {
    let success: Bool
    let imported: Int
    let updated: Int
    let errors: [ImportError]
    let warnings: [ImportWarning]
    let clarifications: [ClarificationRequest]
    let analysisResult: ColumnAnalysisResult?
    
    enum CodingKeys: String, CodingKey {
        case success
        case imported
        case updated
        case errors
        case warnings
        case clarifications
        case analysisResult = "analysis_result"
    }
}

struct ImportError: Codable {
    let row: Int
    let error: String
}

struct ImportWarning: Codable {
    let row: Int
    let warning: String
}

struct ClarificationRequest: Codable {
    let column: String
    let issue: String
    let sampleValues: [String]
    let suggestedMappings: [SuggestedMapping]
    
    enum CodingKeys: String, CodingKey {
        case column
        case issue
        case sampleValues = "sample_values"
        case suggestedMappings = "suggested_mappings"
    }
}

struct SuggestedMapping: Codable {
    let field: String
    let confidence: Double
    let reasoning: String
}

struct ColumnAnalysisResult: Codable {
    let mappings: [String: String]
    let sampleRows: [[String: String]]?
    let confidence: Double
    let detectedFormat: String?
    
    enum CodingKeys: String, CodingKey {
        case mappings
        case sampleRows = "sample_rows"
        case confidence
        case detectedFormat = "detected_format"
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
    let invoiceId: String?
    let amount: Double?
    let invoiceNumber: String?
    let customerName: String?
    let paymentMethod: String?
    let paymentDate: String?
    let createdAt: String?
    
    enum CodingKeys: String, CodingKey {
        case id
        case invoiceId = "invoice_id"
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

struct BookkeepingPayrollSummary: Codable {
    let totalRuns: Int?
    let totalGross: Double?
    let totalTaxes: Double?
    let totalDeductions: Double?
    let totalNet: Double?
    let employeeCount: Int?
    let runs: [PayrollRunSummary]?
    
    enum CodingKeys: String, CodingKey {
        case totalRuns = "totalRuns"
        case totalGross = "totalGross"
        case totalTaxes = "totalTaxes"
        case totalDeductions = "totalDeductions"
        case totalNet = "totalNet"
        case employeeCount = "employeeCount"
        case runs
    }
}

struct PayrollRunSummary: Codable, Identifiable {
    let id: String
    let runNumber: String?
    let payDate: String?
    let totalGross: Double?
    let totalTaxes: Double?
    let totalDeductions: Double?
    let totalNet: Double?
    let employeeCount: Int?
    
    enum CodingKeys: String, CodingKey {
        case id
        case runNumber = "runNumber"
        case payDate = "payDate"
        case totalGross = "totalGross"
        case totalTaxes = "totalTaxes"
        case totalDeductions = "totalDeductions"
        case totalNet = "totalNet"
        case employeeCount = "employeeCount"
    }
}

struct TransactionCategory: Codable {
    let category: String
    let accountCode: String?
    let taxDeductible: Bool?
    let notes: String?
}

struct ReconciliationResult: Codable {
    let matched: Int?
    let unmatched: Int?
    let discrepancies: [ReconciliationDiscrepancy]?
}

struct ReconciliationDiscrepancy: Codable {
    let type: String?
    let invoiceId: String?
    let invoiceNumber: String?
    let expected: Double?
    let actual: Double?
    let difference: Double?
}

struct BookkeepingReport: Codable {
    let period: ReportPeriod?
    let income: ReportIncome?
    let expenses: ReportExpenses?
    let profit: Double?
    let transactions: [BookkeepingTransaction]?
}

struct ReportPeriod: Codable {
    let start: String?
    let end: String?
}

struct ReportIncome: Codable {
    let total: Double?
    let byCategory: [String: Double]?
    let byCustomer: [String: Double]?
}

struct ReportExpenses: Codable {
    let total: Double?
    let byCategory: [String: Double]?
    let bySupplier: [String: Double]?
}

struct BookkeepingTransaction: Codable, Identifiable {
    let id: String
    let date: String?
    let description: String?
    let amount: Double?
    let type: String?
    let category: String?
    let accountCode: String?
    let invoiceId: String?
    let paymentId: String?
    let notes: String?
}

struct BookkeepingTrends: Codable {
    let months: Int?
    let trends: [TrendData]?
    let summary: TrendSummary?
}

struct TrendData: Codable {
    let month: String?
    let income: Double?
    let expenses: Double?
    let profit: Double?
}

struct TrendSummary: Codable {
    let averageIncome: Double?
    let averageExpenses: Double?
    let averageProfit: Double?
    let growthRate: Double?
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
    let services: SyncServices?
    
    enum CodingKeys: String, CodingKey {
        case status
        case lastSync = "lastSync"
        case services
    }
}

struct SyncServices: Codable {
    let jobs: SyncServiceStatus?
    let customers: SyncServiceStatus?
    let invoices: SyncServiceStatus?
}

struct SyncServiceStatus: Codable {
    let lastSync: String?
    let status: String?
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

