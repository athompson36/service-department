# Quick Start: Running E2E Tests

## Prerequisites

1. **Server must be running** at `http://192.168.4.100:4000`
2. **API key** must be available (see below)

## Step 1: Navigate to Backend Directory

```bash
cd /Users/andrew/Documents/FS-Tech/service-departmen/backend
```

## Step 2: Check Server Status

```bash
curl http://192.168.4.100:4000/
```

If you get a connection error, start the server:
```bash
ssh andrew@192.168.4.100 "docker restart service-department-backend"
```

Wait ~20 seconds for the server to start.

## Step 3: Get API Key

The API key is hardcoded in `scripts/setup-rod-api-key.ts`:
```
tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349
```

Or run the setup script to verify/create it:
```bash
ssh andrew@192.168.4.100 "docker exec service-department-backend npx ts-node scripts/setup-rod-api-key.ts"
```

## Step 4: Run E2E Tests

### Option 1: Using the helper script (Recommended)
```bash
cd /Users/andrew/Documents/FS-Tech/service-departmen/backend
./scripts/run-e2e-tests.sh
```

### Option 2: Manual run
```bash
cd /Users/andrew/Documents/FS-Tech/service-departmen/backend
export TEST_API_KEY="tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349"
npx ts-node scripts/e2e-test.ts --api-url=http://192.168.4.100:4000
```

## Troubleshooting

### Server Not Running
```bash
# Check status
ssh andrew@192.168.4.100 "docker ps | grep service-department-backend"

# Start/restart
ssh andrew@192.168.4.100 "docker restart service-department-backend"

# Check logs
ssh andrew@192.168.4.100 "docker logs service-department-backend --tail 20"
```

### Missing API_KEY_SECRET
If server fails to start with "API_KEY_SECRET not set":
```bash
ssh andrew@192.168.4.100 "docker exec service-department-backend sh -c 'echo API_KEY_SECRET=your-secret-here >> /app/.env'"
ssh andrew@192.168.4.100 "docker restart service-department-backend"
```

### Connection Refused
- Verify server is running: `curl http://192.168.4.100:4000/`
- Check firewall/network connectivity
- Verify Docker container is running

## Test Coverage

The E2E tests cover:
- ✅ Health check & API status
- ✅ Customer management
- ✅ Billing profiles
- ✅ Job creation
- ✅ Parts & materials
- ✅ Quote generation
- ✅ Invoice generation
- ✅ Payment processing
- ✅ Compliance tracking
- ✅ Supplier management
- ✅ Scheduling
- ✅ API versioning

## Expected Results

A successful run will show:
- ✅ Green checkmarks for passing tests
- ❌ Red X's for failing tests (with error messages)
- Summary at the end with pass/fail counts

