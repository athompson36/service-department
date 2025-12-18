# Self-Hosted Calendar and Scheduling System

## Overview

The Service Department OS includes a fully self-hosted calendar and scheduling system. All calendar data is stored in your database - no external dependencies required. External calendar sync (like Google Calendar) is completely optional.

## Architecture

### Database-First Design
- All scheduling data stored in `jobs` table
- Calendar views generated from database queries
- No external API dependencies for core functionality
- External sync is optional and non-blocking

### Core Components

1. **Calendar Service** (`backend/src/services/calendarService.ts`)
   - Generates calendar views from database
   - Handles day, week, and month views
   - Calculates available time slots
   - Provides calendar statistics

2. **Calendar Routes** (`backend/src/routes/calendar.ts`)
   - RESTful API endpoints for calendar data
   - All endpoints query database directly

3. **Mobile Calendar Service** (`mobile/src/services/calendarService.ts`)
   - Client-side service for consuming calendar APIs
   - Type-safe interfaces for calendar data

## API Endpoints

### Get Calendar Events
```
GET /api/calendar/events?startDate=2024-01-01&endDate=2024-01-31&status=scheduled,working
```

Returns all calendar events (jobs) for a date range.

**Query Parameters:**
- `startDate` (required): ISO date string
- `endDate` (required): ISO date string
- `status` (optional): Comma-separated list of statuses
- `includeCancelled` (optional): Include cancelled jobs (default: false)

**Response:**
```json
{
  "data": [
    {
      "id": "job-id",
      "jobId": "job-id",
      "title": "Job 24-066: Customer Name",
      "description": "Job notes",
      "startTime": "2024-01-15T09:00:00Z",
      "endTime": "2024-01-15T11:00:00Z",
      "location": "123 Main St, City, State 12345",
      "status": "scheduled",
      "jobNumber": "24-066",
      "customerName": "Customer Name",
      "contactPhone": "555-1234",
      "duration": 120,
      "travelTime": 30
    }
  ],
  "summary": {
    "count": 10,
    "startDate": "2024-01-01T00:00:00Z",
    "endDate": "2024-01-31T23:59:59Z"
  }
}
```

### Get Calendar Day
```
GET /api/calendar/day?date=2024-01-15
```

Returns calendar view for a specific day.

**Query Parameters:**
- `date` (optional): ISO date string (default: today)

**Response:**
```json
{
  "data": {
    "date": "2024-01-15T00:00:00Z",
    "events": [...],
    "totalJobs": 3,
    "totalDuration": 360
  }
}
```

### Get Calendar Week
```
GET /api/calendar/week?startDate=2024-01-15
```

Returns calendar view for a week starting from the specified date.

**Query Parameters:**
- `startDate` (optional): ISO date string (default: today)

**Response:**
```json
{
  "data": {
    "startDate": "2024-01-14T00:00:00Z",
    "endDate": "2024-01-20T23:59:59Z",
    "days": [
      {
        "date": "2024-01-14T00:00:00Z",
        "events": [...],
        "totalJobs": 2,
        "totalDuration": 240
      },
      ...
    ],
    "totalJobs": 15
  }
}
```

### Get Calendar Month
```
GET /api/calendar/month?year=2024&month=0
```

Returns calendar view for a month.

**Query Parameters:**
- `year` (optional): Year (default: current year)
- `month` (optional): Month 0-11 (default: current month)

**Response:**
```json
{
  "data": {
    "year": 2024,
    "month": 0,
    "weeks": [...],
    "totalJobs": 45
  }
}
```

### Get Available Time Slots
```
GET /api/calendar/available-slots?date=2024-01-15&duration=120&bufferMinutes=30
```

Returns available time slots for scheduling a job on a specific date.

**Query Parameters:**
- `date` (required): ISO date string
- `duration` (optional): Job duration in minutes (default: 120)
- `bufferMinutes` (optional): Buffer between jobs in minutes (default: 30)

**Response:**
```json
{
  "data": [
    {
      "start": "2024-01-15T08:00:00Z",
      "end": "2024-01-15T10:00:00Z",
      "available": true
    },
    {
      "start": "2024-01-15T08:30:00Z",
      "end": "2024-01-15T10:30:00Z",
      "available": false
    },
    ...
  ],
  "summary": {
    "date": "2024-01-15T00:00:00Z",
    "totalSlots": 18,
    "availableSlots": 12
  }
}
```

### Get Calendar Statistics
```
GET /api/calendar/stats?startDate=2024-01-01&endDate=2024-01-31
```

Returns calendar statistics for a date range.

**Query Parameters:**
- `startDate` (required): ISO date string
- `endDate` (required): ISO date string

**Response:**
```json
{
  "data": {
    "totalJobs": 45,
    "totalHours": 90,
    "jobsByStatus": {
      "scheduled": 30,
      "working": 10,
      "complete": 5
    },
    "jobsByDay": [
      {
        "date": "2024-01-15",
        "count": 3
      },
      ...
    ]
  }
}
```

## Calendar Event Structure

Calendar events are generated from scheduled jobs in the database:

```typescript
interface CalendarEvent {
  id: string;              // Job ID
  jobId: string;            // Job ID
  title: string;            // "Job {jobNumber}: {customerName}"
  description?: string;     // Job notes
  startTime: Date;          // scheduledFor
  endTime: Date;            // scheduledFor + scheduledDuration
  location?: string;        // Full job site address
  status: string;           // Job status
  jobNumber?: string;       // Job number
  customerName?: string;    // Customer name
  contactPhone?: string;    // Contact phone
  duration?: number;       // Minutes
  travelTime?: number;      // Minutes
}
```

## Usage in Mobile App

```typescript
import { calendarService } from '../services/calendarService';

// Get events for a date range
const events = await calendarService.getEvents({
  startDate: '2024-01-01',
  endDate: '2024-01-31',
  status: ['scheduled', 'working'],
});

// Get calendar day
const day = await calendarService.getDay('2024-01-15');

// Get calendar week
const week = await calendarService.getWeek('2024-01-15');

// Get calendar month
const month = await calendarService.getMonth(2024, 0); // January 2024

// Get available time slots
const slots = await calendarService.getAvailableSlots({
  date: '2024-01-15',
  duration: 120,
  bufferMinutes: 30,
});

// Get statistics
const stats = await calendarService.getStats({
  startDate: '2024-01-01',
  endDate: '2024-01-31',
});
```

## Integration with Scheduling

The calendar system integrates seamlessly with the scheduling system:

1. **Schedule a Job**: When a job is scheduled via `POST /api/jobs/:id/schedule`, it automatically appears in calendar views
2. **Unschedule a Job**: When a job is unscheduled via `POST /api/jobs/:id/unschedule`, it's removed from calendar views
3. **Conflict Detection**: Calendar service can check for conflicts when scheduling

## Benefits

1. **100% Data Ownership**: All calendar data in your database
2. **No External Dependencies**: Works without Google Calendar or any external service
3. **Fast Performance**: Direct database queries, no API calls
4. **Privacy**: All data stays in your system
5. **Reliability**: Works even if external services are down
6. **Flexibility**: Can customize calendar views and features

## Future Enhancements

- Recurring jobs/schedules
- Team member calendars
- Resource scheduling (vehicles, equipment)
- Calendar export (ICS format)
- Calendar sharing
- Time zone support
- Calendar notifications/reminders









