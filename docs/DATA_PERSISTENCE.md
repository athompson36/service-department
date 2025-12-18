# Data Persistence & Local Storage

## What Happened

When we switched from Prisma Accelerate to direct PostgreSQL connection, a new empty database was created, causing data loss. The old database was using Prisma Accelerate which connected to ports 51214/51215, but those ports are no longer accessible.

## Solution Implemented

### 1. Local Storage Service (`mobile/src/services/localStorageService.ts`)

All app data is now stored locally on the device using AsyncStorage:

- **Jobs**: Cached locally, synced with server
- **Customers**: Cached locally, synced with server
- **Quotes**: Cached locally, synced with server
- **Invoices**: Cached locally, synced with server
- **Sync Queue**: Tracks offline changes that need to be synced

### 2. Updated Services

**Job Service** (`mobile/src/services/jobService.ts`):
- Loads from local storage first
- Falls back to cached data if server is unavailable
- Saves all changes locally immediately
- Queues offline changes for sync

**Customer Service** (`mobile/src/services/customerService.ts`):
- Same pattern as Job Service
- Works offline with cached data
- Syncs when server is available

### 3. Sync Service (`mobile/src/services/syncService.ts`)

Handles syncing offline changes when connection is restored:

- **syncAll()**: Syncs all pending changes from queue
- **syncFromServer()**: Full refresh from server
- **isServerAvailable()**: Checks server connectivity

### 4. Database Backups

**Backup Script** (`backend/scripts/backup-database.ts`):
- Creates SQL backups of the database
- Stores in `backend/backups/` directory
- Keeps last 10 backups automatically

**Auto-Backup Setup** (`backend/scripts/setup-auto-backup.sh`):
- Sets up daily backups at 2 AM
- Runs via cron job
- Logs to `backups/backup.log`

## How It Works

### Normal Operation (Online)

1. App loads data from server
2. Data is saved to local storage
3. Changes are synced immediately to server
4. Local storage is updated with server response

### Offline Operation

1. App loads data from local storage (cached)
2. Changes are saved locally immediately
3. Changes are queued for sync
4. When connection is restored, sync service processes queue

### Data Flow

```
User Action
    ↓
Save to Local Storage (immediate)
    ↓
Try to Sync to Server
    ├─ Success → Update Local Storage with Server ID
    └─ Failure → Queue for Later Sync
```

## Benefits

1. **No Data Loss**: All data is stored locally first
2. **Offline Support**: App works even when server is unavailable
3. **Fast Loading**: Cached data loads instantly
4. **Automatic Sync**: Changes sync when connection is restored
5. **Backup Protection**: Daily database backups prevent catastrophic loss

## Usage

### Manual Backup

```bash
cd backend
npx ts-node scripts/backup-database.ts
```

### Setup Auto-Backups

```bash
cd backend
./scripts/setup-auto-backup.sh
```

### Sync Offline Changes

The sync service runs automatically when:
- App comes back online
- User pulls to refresh
- App starts up (checks for pending sync)

### Clear Local Storage (Use with Caution)

```typescript
import { localStorageService } from './services/localStorageService';
await localStorageService.clearAll();
```

## Future Improvements

1. **Conflict Resolution**: Handle conflicts when same data is modified offline and online
2. **Selective Sync**: Only sync changed data, not full refresh
3. **Compression**: Compress local storage data to save space
4. **Encryption**: Encrypt sensitive data in local storage
5. **Backup to Cloud**: Automatically backup database to cloud storage

## Important Notes

- **Local storage is device-specific**: Data is stored on each device
- **Sync queue is persistent**: Offline changes are saved until synced
- **Backups are manual by default**: Set up auto-backups for production
- **Database URL changes**: Always backup before changing database connection









