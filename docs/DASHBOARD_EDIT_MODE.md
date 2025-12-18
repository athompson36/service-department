# Dashboard Edit Mode - macOS Admin App

Complete guide to the fully editable and configurable dashboard with AI integration.

## Overview

The macOS admin dashboard is now completely editable and configurable, with full AI integration for layout suggestions and widget creation.

## Features

### Edit Mode
- **Toggle**: Click "Edit" button in header to enter edit mode
- **Visual Indicators**: Widgets show edit controls when in edit mode
- **Drag and Drop**: Drag widgets to reorder (grid-based positioning)
- **Quick Actions**: Edit, delete, resize widgets directly

### Widget Management
- **Create Widgets**: Click "+ Add Widget" button
- **Edit Widgets**: Click edit button on any widget
- **Delete Widgets**: Click delete button with confirmation
- **Hide/Show**: Toggle widget visibility
- **Resize**: Adjust widget width and height (1-4 columns/rows)

### Widget Types

1. **Metric Widget**
   - Displays a single value with optional subtitle
   - Supports number formatting (percentages, time, currency)
   - Customizable icon and color

2. **Line Chart**
   - Time series data visualization
   - Customizable colors and styling

3. **Bar Chart**
   - Comparison data visualization
   - Supports multiple data series

4. **Pie Chart**
   - Distribution visualization
   - Automatic color assignment

5. **Table Widget**
   - Tabular data display
   - Sortable columns

6. **Custom Widget**
   - Fully customizable content
   - Supports custom React components

### Data Sources

- **System Health**: System status, database health, uptime, memory
- **Metrics**: Endpoint metrics, request counts, response times
- **Jobs**: Job counts, status breakdowns
- **Customers**: Customer counts, statistics
- **Employees**: Employee counts, role breakdowns
- **AI Agents**: Agent status, configuration counts
- **Endpoints**: Endpoint health, performance metrics
- **Custom**: Custom data sources

### AI Integration

#### AI Widget Creation
1. Open Widget Builder
2. Go to "AI Assistant" section
3. Describe the widget you want: "Show me a chart of error rates over time"
4. AI generates complete widget configuration
5. Review and save

#### AI Layout Suggestions
- Click "🤖 AI Suggest Layout" button
- AI analyzes your preferences and current setup
- Generates optimal widget arrangement
- Applies suggested layout automatically

#### AI Layout Optimization
- Click "🤖 AI Optimize" button
- AI analyzes current layout
- Suggests improvements for:
  - Better information density
  - Improved visual flow
  - Reduced empty space
  - Better widget grouping

### Configuration

#### Widget Properties
- **Title**: Display name
- **Icon**: Emoji icon (1-2 characters)
- **Color**: Hex color code
- **Type**: Widget type (metric, chart, table, etc.)
- **Data Source**: Where to get data from
- **Data Path**: JSON path to specific value (e.g., "overview.totalRequests")
- **Size**: Width and height in grid units (1-4)
- **Position**: X and Y grid coordinates
- **Visible**: Show/hide widget

#### Layout Settings
- **Columns**: Number of grid columns (default: 4)
- **Gap**: Spacing between widgets (default: 20px)
- **Row Height**: Height of each grid row (default: 100px)

### Persistence

- All configurations saved to localStorage
- Automatically loads on app start
- Reset to default available
- Export/import support (future)

## Usage Examples

### Creating a Custom Metric Widget
1. Enter edit mode
2. Click "+ Add Widget"
3. Fill in:
   - Title: "Active Jobs"
   - Icon: "🔧"
   - Color: "#007AFF"
   - Type: Metric
   - Data Source: Jobs
   - Data Path: "length" (for array length)
4. Save

### Creating a Chart with AI
1. Enter edit mode
2. Click "+ Add Widget"
3. In AI Assistant section, type: "Create a pie chart showing endpoint status distribution"
4. AI generates widget with:
   - Correct chart type
   - Proper data source (metrics)
   - Correct data path (status)
   - Appropriate colors
5. Review and save

### Optimizing Layout
1. Arrange widgets manually
2. Click "🤖 AI Optimize"
3. AI suggests better arrangement
4. Review changes and accept

## Best Practices

1. **Group Related Widgets**: Place related metrics together
2. **Use Appropriate Sizes**: Large charts for important data, small metrics for quick reference
3. **Color Coding**: Use consistent colors for related widgets
4. **Data Paths**: Use dot notation for nested JSON (e.g., "database.status")
5. **AI Suggestions**: Use AI to discover optimal layouts and widget configurations

## Technical Details

### Widget Data Extraction
- Uses JSON path navigation for data extraction
- Supports nested objects and arrays
- Automatic type conversion and formatting
- Fallback to "N/A" for missing data

### Grid System
- CSS Grid-based layout
- Responsive column system
- Automatic positioning
- Drag-and-drop positioning

### AI Agent
- Uses Email AI Agent (GPT-4o-mini) for widget creation
- Uses Job Interpretation Agent (GPT-4o) for layout optimization
- Returns structured JSON configurations
- Handles natural language descriptions

## Future Enhancements

- Widget templates library
- Export/import dashboard configurations
- Widget sharing between users
- Real-time collaboration
- Advanced chart customization
- Custom widget scripting
- Widget marketplace









