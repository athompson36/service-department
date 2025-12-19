# Database Migrations Needed for New Features

This document outlines the database models and migrations needed to fully implement the recently added features.

## Overview

Several new services have been created that require additional database models for full functionality:

1. **Job Completion Checklist** - Requires `JobChecklistItem` model
2. **Job Notes History** - Requires `JobNoteHistory` model  
3. **Customer Communication History** - Requires `CustomerCommunication` model

## 1. Job Completion Checklist

### Model: `JobChecklistItem`

```prisma
model JobChecklistItem {
  id          String    @id @default(cuid())
  jobId       String    @map("job_id")
  title       String
  description String?   @db.Text
  completed   Boolean   @default(false)
  completedBy String?   @map("completed_by") // User ID
  completedAt DateTime? @map("completed_at")
  required    Boolean   @default(false)
  order       Int       @default(0)
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")

  job Job @relation(fields: [jobId], references: [id], onDelete: Cascade)

  @@index([jobId])
  @@index([completed])
  @@map("job_checklist_items")
}
```

### Migration Steps

1. Add relation to `Job` model:
```prisma
model Job {
  // ... existing fields
  checklistItems JobChecklistItem[]
}
```

2. Run migration:
```bash
npx prisma migrate dev --name add_job_checklist_items
```

## 2. Job Notes History

### Model: `JobNoteHistory`

```prisma
model JobNoteHistory {
  id            String   @id @default(cuid())
  jobId         String   @map("job_id")
  previousNotes String?  @map("previous_notes") @db.Text
  newNotes      String   @map("new_notes") @db.Text
  changedBy     String   @map("changed_by") // User ID
  changeType    String   @map("change_type") // "created", "updated", "appended", "deleted"
  createdAt     DateTime @default(now()) @map("created_at")

  job       Job  @relation(fields: [jobId], references: [id], onDelete: Cascade)
  changedByUser User @relation(fields: [changedBy], references: [id], onDelete: Cascade)

  @@index([jobId])
  @@index([changedBy])
  @@index([createdAt])
  @@map("job_note_history")
}
```

### Migration Steps

1. Add relations:
```prisma
model Job {
  // ... existing fields
  noteHistory JobNoteHistory[]
}

model User {
  // ... existing fields
  jobNoteHistoryChanges JobNoteHistory[]
}
```

2. Run migration:
```bash
npx prisma migrate dev --name add_job_note_history
```

## 3. Customer Communication History

### Model: `CustomerCommunication`

```prisma
model CustomerCommunication {
  id         String    @id @default(cuid())
  customerId String    @map("customer_id")
  jobId      String?   @map("job_id")
  type       String    // "email", "call", "sms", "meeting", "note", "quote", "invoice", "payment"
  direction  String    // "inbound", "outbound"
  subject    String?   @db.Text
  content    String    @db.Text
  from       String?   // Email address, phone number, or user ID
  to         String?   // Email address, phone number, or user ID
  userId     String?   @map("user_id") // User who initiated/received
  metadata   Json?     // Additional data (duration, attachments, etc.)
  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")

  customer Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)
  job      Job?     @relation(fields: [jobId], references: [id], onDelete: SetNull)
  user     User?    @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([customerId])
  @@index([jobId])
  @@index([userId])
  @@index([type])
  @@index([createdAt])
  @@map("customer_communications")
}
```

### Migration Steps

1. Add relations:
```prisma
model Customer {
  // ... existing fields
  communications CustomerCommunication[]
}

model Job {
  // ... existing fields
  communications CustomerCommunication[]
}

model User {
  // ... existing fields
  communications CustomerCommunication[]
}
```

2. Run migration:
```bash
npx prisma migrate dev --name add_customer_communications
```

## Implementation Status

### Current Status
- ✅ Services created and functional
- ✅ API routes implemented
- ✅ Validation and error handling in place
- ⚠️ Database models needed for full functionality

### Partial Functionality
These services currently work with existing models where possible:
- **Job Notes History**: Works with existing `Job.notes` field, but history tracking requires the new model
- **Customer Communication**: Service structure ready, but storage requires the new model
- **Job Completion Checklist**: Templates and logic ready, but persistence requires the new model

### Next Steps

1. **Create Prisma Schema Updates**
   - Add the three new models to `backend/prisma/schema.prisma`
   - Add necessary relations to existing models

2. **Generate Migration**
   ```bash
   cd backend
   npx prisma migrate dev --name add_job_and_customer_tracking_models
   ```

3. **Update Services**
   - Update `jobCompletionChecklistService.ts` to use Prisma models
   - Update `jobNotesHistoryService.ts` to use Prisma models
   - Update `customerCommunicationService.ts` to use Prisma models

4. **Test**
   - Test checklist creation and updates
   - Test note history tracking
   - Test communication recording and retrieval

## Benefits After Migration

Once these models are added:

1. **Job Completion Checklist**
   - Persistent checklist items per job
   - Track completion status and who completed items
   - Ensure all required tasks are completed before job closure

2. **Job Notes History**
   - Complete audit trail of all note changes
   - See who made changes and when
   - Restore previous note versions if needed

3. **Customer Communication History**
   - Complete record of all customer interactions
   - Filter by type, date, job, etc.
   - Better customer relationship management
   - Compliance and audit requirements

## Notes

- All services are designed to work gracefully without the models (returning empty arrays/placeholders)
- API routes return appropriate error messages when models are not available
- Services can be enhanced incrementally as models are added
- No breaking changes to existing functionality

