# Auto-Deploy Backend Tool

## Overview

Automated tool to deploy backend code changes to the remote server (`andrew@192.168.4.100`) whenever changes are made.

## Features

- **Automatic Change Detection**: Detects code, schema, and dependency changes
- **Smart Deployment**: Only runs necessary steps based on what changed
- **Health Verification**: Automatically verifies container health after deployment
- **File Watching**: Can watch for changes and auto-deploy
- **Git Hooks**: Optional git hooks for automatic deployment on commit/push

## Setup

### 1. Install Dependencies

**macOS:**
```bash
brew install fswatch
```

**Linux:**
```bash
sudo apt-get install inotify-tools
```

### 2. Setup Git Hooks (Optional)

```bash
./scripts/setup-auto-deploy.sh
```

This will:
- Install post-commit hook (deploys after commit)
- Optionally install pre-push hook (deploys before push)

### 3. Configure Server Paths

Update `scripts/auto-deploy-backend.sh` if your server paths differ:
- `PROJECT_DIR`: Project root directory on server
- `BACKEND_DIR`: Backend directory path

The script will auto-detect common locations, but you can hardcode if needed.

## Usage

### One-Time Deployment

```bash
./scripts/auto-deploy-backend.sh --once
```

### Watch Mode (Continuous)

```bash
./scripts/auto-deploy-backend.sh --watch
```

This will:
- Watch for file changes in `backend/` directory
- Automatically deploy when changes are detected
- Debounce rapid changes (5 second delay)
- Continue watching until Ctrl+C

### Git Hooks (Automatic)

After running `setup-auto-deploy.sh`, deployments happen automatically:
- **post-commit**: Deploys after each commit (if backend files changed)
- **pre-push**: Deploys before pushing (if backend files changed)

## What Gets Deployed

The tool automatically detects what changed:

1. **Code Changes**: Any `.ts`, `.js`, or other backend files
   - Rebuilds container
   - Restarts service
   - Verifies health

2. **Schema Changes**: `schema.prisma` modified
   - Runs database migrations
   - Generates Prisma Client
   - Rebuilds and restarts

3. **Dependency Changes**: `package.json` or `package-lock.json` modified
   - Runs `npm install`
   - Rebuilds container
   - Restarts service

## Deployment Process

1. **SSH into server**
2. **Find project directory** (auto-detected)
3. **Pull latest code** (if using git)
4. **Install dependencies** (if package.json changed)
5. **Run migrations** (if schema changed)
6. **Rebuild container**
7. **Restart service**
8. **Wait for startup** (10 seconds)
9. **Verify container running**
10. **Check health endpoint**
11. **Show recent logs**

## Configuration

### Server Connection

Edit `scripts/auto-deploy-backend.sh`:
```bash
SERVER="andrew@192.168.4.100"
```

### Debounce Time (Watch Mode)

Edit the `debounce_seconds` variable:
```bash
local debounce_seconds=5  # Wait 5 seconds between deployments
```

### Excluded Files/Directories

The watcher automatically excludes:
- `node_modules/`
- `.git/`
- `dist/`

## Manual Override

To deploy manually without auto-detection:

```bash
# Deploy with specific change type
ssh andrew@192.168.4.100 "cd ~/service-department/backend && \
  npm install && \
  npm run db:migrate:deploy && \
  docker-compose build backend && \
  docker-compose up -d backend"
```

## Troubleshooting

### File Watcher Not Working

**macOS:**
```bash
brew install fswatch
```

**Linux:**
```bash
sudo apt-get install inotify-tools
```

### SSH Connection Issues

Ensure SSH key is set up:
```bash
ssh-copy-id andrew@192.168.4.100
```

### Deployment Failing

Check server logs:
```bash
ssh andrew@192.168.4.100 "docker-compose logs --tail=100 backend"
```

## Integration with IDE

### VS Code

Add to `.vscode/tasks.json`:
```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "Deploy Backend",
      "type": "shell",
      "command": "./scripts/auto-deploy-backend.sh --once",
      "problemMatcher": []
    }
  ]
}
```

### Cursor

The `.cursorrules` file already includes deployment reminders. The auto-deploy tool can be triggered manually or via git hooks.

## Safety Features

- **Change Detection**: Only deploys when backend files actually change
- **Health Verification**: Verifies container is healthy before considering deployment successful
- **Error Handling**: Stops on errors and shows logs
- **Debouncing**: Prevents rapid-fire deployments in watch mode

## Disabling Auto-Deploy

To disable git hooks:
```bash
rm .git/hooks/post-commit
rm .git/hooks/pre-push
```

To stop watch mode:
Press `Ctrl+C`

## Logs

Deployment logs are shown in real-time. For server-side logs:
```bash
ssh andrew@192.168.4.100 "docker-compose logs -f backend"
```


