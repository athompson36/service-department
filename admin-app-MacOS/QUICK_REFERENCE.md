# Admin App macOS - Quick Reference Guide

## Project Structure

```
ServiceDepartmentAdmin/
├── Components/          # Reusable UI components
│   ├── AsyncButton.swift
│   ├── EmptyStateView.swift
│   ├── ExportMenu.swift
│   ├── LoadingOverlay.swift
│   ├── SuccessToast.swift
│   └── ValidatedTextField.swift
│
├── Services/            # Business logic and API
│   ├── APIService.swift
│   ├── AuthenticationManager.swift
│   ├── CSVGenerator.swift
│   ├── ErrorLoggingService.swift
│   └── ExportService.swift
│
├── Utils/               # Utilities and helpers
│   ├── ErrorAlert.swift
│   ├── ErrorHandler.swift
│   ├── ErrorState.swift
│   ├── KeychainService.swift
│   ├── LoadingState.swift
│   └── Validation/
│       ├── FormValidator.swift
│       ├── ValidationRule.swift
│       └── Validators.swift
│
└── Views/               # SwiftUI views
    ├── AIAgentsView.swift
    ├── BookkeepingView.swift
    ├── ComplianceView.swift
    ├── CustomersView.swift
    ├── DashboardView.swift
    ├── EmployeesView.swift
    ├── InvoicesView.swift
    ├── JobsView.swift
    ├── LegalAidView.swift
    ├── MaterialsView.swift
    ├── PaymentsView.swift
    ├── PayrollView.swift
    ├── QuotesView.swift
    ├── ReportsView.swift
    ├── SchedulingView.swift
    ├── TimeCardsView.swift
    └── ... (other views)
```

---

## Key Components

### Error Handling
```swift
// Use ErrorState for errors
@State private var error: ErrorState?

// Display errors
.errorAlert(error: $error)

// Handle errors
let errorState = ErrorHandler.handle(error)
ErrorLoggingService.shared.log(error, context: "ViewName")
```

### Validation
```swift
// Use ValidatedTextField
ValidatedTextField("Email", text: $email, rules: [EmailValidator()])

// Available validators
RequiredValidator()
EmailValidator()
PhoneValidator()
NumberValidator(min: 0)
IntegerValidator(min: 0)
```

### Loading States
```swift
// Use LoadingOverlay
.loadingOverlay(isLoading: isSaving, message: "Saving...")

// Use AsyncButton
AsyncButton("Save", action: { await saveData() })
```

### Empty States
```swift
EmptyStateView(
    icon: "folder",
    title: "No Items",
    message: "Get started by creating your first item",
    actionTitle: "Create Item",
    action: { showCreate = true }
)
```

### Export Functionality
```swift
// Add export menu to toolbar
.toolbar {
    ToolbarItem(placement: .primaryAction) {
        ExportMenu(onExportCSV: {
            Task { await exportData() }
        })
    }
}

// Export function
private func exportData() async {
    do {
        let fileURL = try ExportService.shared.exportJobs(jobs)
        await MainActor.run {
            ExportService.shared.presentSavePanel(fileURL: fileURL, fileName: "export") { _ in }
        }
    } catch {
        // Handle error
    }
}
```

---

## Common Patterns

### List View Pattern
```swift
struct MyListView: View {
    @State private var items: [Item] = []
    @State private var isLoading = false
    @State private var error: ErrorState?
    @State private var searchText: String = ""
    @State private var showCreateModal = false
    
    var filteredItems: [Item] {
        searchText.isEmpty ? items : items.filter { /* filter logic */ }
    }
    
    var body: some View {
        ZStack {
            theme.background(for: scheme).ignoresSafeArea()
            VStack {
                // Search bar
                HStack {
                    TextField("Search...", text: $searchText)
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "plus")
                    }
                }
                .padding()
                
                // Content
                if isLoading {
                    ProgressView("Loading...")
                } else if let error = error {
                    ErrorView(error: error) { await loadItems() }
                } else if filteredItems.isEmpty {
                    EmptyStateView(...)
                } else {
                    List(filteredItems) { item in
                        // Item row
                    }
                }
            }
        }
        .navigationTitle("Items")
        .task { await loadItems() }
        .sheet(isPresented: $showCreateModal) {
            CreateItemView(...)
        }
    }
}
```

### Create/Edit Form Pattern
```swift
struct CreateItemView: View {
    @State private var name: String = ""
    @State private var isSaving = false
    @State private var error: ErrorState?
    @State private var showSuccess = false
    
    var body: some View {
        NavigationStack {
            Form {
                ValidatedTextField("Name", text: $name, rules: [RequiredValidator()])
            }
            .navigationTitle("Create Item")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("Save", action: { await saveItem() })
                        .disabled(name.isEmpty)
                }
            }
            .errorAlert(error: $error)
            .loadingOverlay(isLoading: isSaving, message: "Saving...")
            .alert("Success", isPresented: $showSuccess) {
                Button("OK") { dismiss() }
            } message: {
                Text("Item created successfully")
            }
        }
    }
    
    private func saveItem() async {
        isSaving = true
        error = nil
        
        do {
            _ = try await APIService.shared.createItem(data: ["name": name])
            await MainActor.run {
                isSaving = false
                showSuccess = true
            }
        } catch {
            let errorState = ErrorHandler.handle(error)
            ErrorLoggingService.shared.log(error, context: "CreateItemView")
            await MainActor.run {
                self.error = errorState
                self.isSaving = false
            }
        }
    }
}
```

---

## API Service Usage

### Making API Calls
```swift
// GET request
let items = try await APIService.shared.getItems()

// POST request
let newItem = try await APIService.shared.createItem(data: [
    "name": "Item Name",
    "status": "active"
])

// PUT request
let updatedItem = try await APIService.shared.updateItem(id: itemId, data: [
    "name": "Updated Name"
])

// DELETE request
try await APIService.shared.deleteItem(id: itemId)
```

---

## Theming

```swift
@Environment(\.appTheme) private var theme
@Environment(\.colorScheme) private var scheme

// Use theme colors
theme.background(for: scheme)
theme.surface(for: scheme)
theme.textPrimary(for: scheme)
theme.textSecondary(for: scheme)
```

---

## Best Practices

### 1. Always Use Error Handling
```swift
do {
    let result = try await APIService.shared.getData()
} catch {
    let errorState = ErrorHandler.handle(error)
    ErrorLoggingService.shared.log(error, context: "ViewName")
    await MainActor.run { self.error = errorState }
}
```

### 2. Use ValidatedTextField for Input
```swift
ValidatedTextField("Email", text: $email, rules: [EmailValidator()])
```

### 3. Show Loading States
```swift
.loadingOverlay(isLoading: isSaving, message: "Saving...")
```

### 4. Provide Empty States
```swift
if items.isEmpty && !isLoading {
    EmptyStateView(...)
}
```

### 5. Use AsyncButton for Async Operations
```swift
AsyncButton("Save", action: { await saveData() })
```

### 6. Always Confirm Destructive Actions
```swift
.alert("Delete Item", isPresented: $showDeleteConfirmation) {
    Button("Cancel", role: .cancel) { }
    Button("Delete", role: .destructive) {
        Task { await deleteItem() }
    }
} message: {
    Text("This action cannot be undone.")
}
```

---

## Troubleshooting

### Common Issues

**1. API Errors**
- Check network connectivity
- Verify API endpoint URLs
- Check authentication token
- Review error logs in ErrorLoggingService

**2. Validation Errors**
- Ensure required fields are filled
- Check validator rules match data format
- Verify field types match expected values

**3. Export Issues**
- Check file permissions
- Verify data format
- Ensure sufficient disk space

**4. UI Not Updating**
- Ensure MainActor.run for UI updates
- Check @State variables are properly bound
- Verify async/await usage

---

## Development Workflow

### Adding a New Entity

1. **Add API Methods** (APIService.swift)
   ```swift
   func getItems() async throws -> [Item]
   func createItem(data: [String: Any?]) async throws -> Item
   func updateItem(id: String, data: [String: Any?]) async throws -> Item
   func deleteItem(id: String) async throws
   ```

2. **Create List View** (Views/ItemsView.swift)
   - Follow list view pattern
   - Add search functionality
   - Add empty state
   - Add create button

3. **Create Detail View** (in ItemsView.swift)
   - Show all fields
   - Add edit/delete buttons
   - Add edit view

4. **Create Forms** (in ItemsView.swift)
   - CreateItemView
   - EditItemView
   - Use ValidatedTextField
   - Add error handling

5. **Add Export** (optional)
   - Add export method to ExportService
   - Add ExportMenu to toolbar
   - Implement export function

---

## Testing Checklist

- [ ] All CRUD operations work
- [ ] Validation works correctly
- [ ] Error handling displays properly
- [ ] Loading states appear
- [ ] Empty states show when appropriate
- [ ] Search functionality works
- [ ] Export works (if implemented)
- [ ] Delete confirmations appear
- [ ] Forms validate correctly
- [ ] Navigation flows work

---

## Quick Commands

### Build Project
```bash
cd admin-app-MacOS
xcodebuild -project ServiceDepartmentAdmin.xcodeproj -scheme ServiceDepartmentAdmin -configuration Debug
```

### Run Tests
```bash
xcodebuild test -project ServiceDepartmentAdmin.xcodeproj -scheme ServiceDepartmentAdmin
```

### Check for Linter Errors
```bash
# In Xcode: Product > Analyze
```

---

**Last Updated:** January 2025  
**Version:** 1.0

