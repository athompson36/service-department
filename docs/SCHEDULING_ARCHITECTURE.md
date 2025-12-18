# Scheduling Architecture

## Core Principle: Database-First, External Sync Optional

All scheduling data is **100% owned and stored in the backend database**. External calendar syncing (Google Calendar, iCloud, etc.) is completely optional and non-blocking.

## Data Flow

### 1. Schedule Job
```
Mobile App → Backend API → Database (PRIMARY)
                    ↓
            Google Calendar (OPTIONAL, non-blocking)
```

**Process:**
1. User schedules job in mobile app
2. Backend **immediately saves** to database:
   - `scheduledFor` (date/time)
   - `scheduledDuration` (minutes)
   - `estimatedTravelTime` (minutes)
   - `status` (updated to "scheduled")
3. If `syncToCalendar` is enabled:
   - Attempts to sync to Google Calendar
   - Updates `calendarEventId` and `calendarSyncStatus` if successful
   - **If sync fails, scheduling still succeeds** - job is saved in database

### 2. Unschedule Job
```
Mobile App → Backend API → Database (PRIMARY)
                    ↓
            Google Calendar (OPTIONAL, non-blocking)
```

**Process:**
1. Backend **immediately removes** schedule from database
2. If `deleteFromCalendar` is enabled:
   - Attempts to delete from Google Calendar
   - **If delete fails, unscheduling still succeeds**

### 3. View Schedule
```
Mobile App → Backend API → Database (ONLY SOURCE)
```

All schedule views come **directly from the database**. No external calendar queries.

## Database Schema

All scheduling data is stored in the `Job` model:

```prisma
model Job {
  scheduledFor        DateTime? @map("scheduled_for")
  scheduledDuration   Int?      @map("scheduled_duration") // minutes
  estimatedTravelTime Int?      @map("estimated_travel_time") // minutes
  calendarEventId     String?   @map("calendar_event_id") // Optional: Google Calendar event ID
  calendarSyncStatus  String?   @map("calendar_sync_status") // "synced", "pending", "error", null
}
```

## API Endpoints

### Schedule Job
```
POST /api/jobs/:id/schedule
Body: {
  scheduledFor: string (ISO date),
  duration?: number (minutes),
  estimatedTravelTime?: number (minutes),
  syncToCalendar?: boolean (OPTIONAL),
  checkConflicts?: boolean
}
```

**Behavior:**
- Always saves to database first
- Calendar sync is optional and non-blocking
- Returns job data from database

### Unschedule Job
```
POST /api/jobs/:id/unschedule
Body: {
  deleteFromCalendar?: boolean (OPTIONAL)
}
```

**Behavior:**
- Always removes from database first
- Calendar deletion is optional and non-blocking

### Get Upcoming Jobs
```
GET /api/scheduling/upcoming?startDate=...&endDate=...
```

**Behavior:**
- Queries database only
- Returns all scheduled jobs from database
- No external calendar queries

## Mobile App

### ScheduleJobScreen
- User selects date/time, duration, travel time
- "Sync to Calendar" is an **optional toggle** (default: off)
- All data is saved to backend database
- Calendar sync happens in background if enabled

### ScheduleScreen
- Displays jobs from database
- No external calendar integration
- All data comes from `/api/scheduling/upcoming`

## External Calendar Sync (Optional)

### Google Calendar
- Only syncs if `syncToCalendar: true` is sent
- Uses stored credentials from `.env` if available
- Sync failures don't prevent scheduling
- Status tracked in `calendarSyncStatus` field

### Manual Sync
```
POST /api/jobs/:id/sync-calendar
```
- Allows manual sync after scheduling
- Useful if initial sync failed
- Still optional - database is source of truth

## Benefits

1. **Data Ownership**: All scheduling data is in your database
2. **Reliability**: Scheduling works even if external services are down
3. **Privacy**: No dependency on external services for core functionality
4. **Flexibility**: Can sync to multiple calendars or none at all
5. **Performance**: Fast queries from local database

## Error Handling

- Calendar sync errors are logged but don't fail the request
- `calendarSyncStatus` tracks sync state:
  - `null`: No sync requested
  - `"pending"`: Sync requested but not completed
  - `"synced"`: Successfully synced
  - `"error"`: Sync failed (but job is still scheduled in database)

## Future Enhancements

- Support for multiple calendar providers (iCloud, Outlook, etc.)
- Two-way sync (read from external calendars)
- Calendar conflict detection from external sources
- All still optional - database remains source of truth









