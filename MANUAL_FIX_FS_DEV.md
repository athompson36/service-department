# Manual Fix for fs-dev - Master AI Route Registration

## Problem
The `app.use("/api/master-ai", masterAIRouter)` line is missing from `backend/src/index.ts` on fs-dev.

## Solution

### Step 1: Check if masterAIRouter is imported
```bash
grep 'import.*masterAIRouter' backend/src/index.ts
```

If it's NOT there, add this line near the top with other imports (around line 26):
```typescript
import { masterAIRouter } from "./routes/master-ai";
```

### Step 2: Find where to add the route
```bash
grep -n 'app.use("/api", schedulingRouter)' backend/src/index.ts
```

This will show the line number (probably around line 125).

### Step 3: Edit the file
```bash
nano backend/src/index.ts
```

Find the line that says:
```typescript
app.use("/api", schedulingRouter);
```

**BEFORE that line**, add these lines:
```typescript
// IMPORTANT: Mount specific routes BEFORE generic /api routes to prevent route interception
app.use("/api/master-ai", masterAIRouter);
app.use("/api/cost-savings", costSavingsRouter);
```

So it should look like:
```typescript
// ... other routes ...
app.use("/api/employees", employeesRouter);
// IMPORTANT: Mount specific routes BEFORE generic /api routes to prevent route interception
app.use("/api/master-ai", masterAIRouter);
app.use("/api/cost-savings", costSavingsRouter);
app.use("/api", schedulingRouter);  // This should be AFTER master-ai
// ... rest of routes ...
```

### Step 4: Verify
```bash
grep -n 'app.use("/api' backend/src/index.ts | grep -E 'master-ai|scheduling'
```

Should show:
```
134:app.use("/api/master-ai", masterAIRouter);
135:app.use("/api/cost-savings", costSavingsRouter);
125:app.use("/api", schedulingRouter);
```

### Step 5: Restart backend
```bash
docker-compose restart backend
```

### Step 6: Test
```bash
curl http://192.168.4.100:4000/api/master-ai/test
```

Should return: `{"success":true,"message":"Master AI router is working",...}`
