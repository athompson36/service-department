#!/bin/bash
# Git Hook for Auto-Deploy
# Install as post-commit or pre-push hook
# Usage: ln -s ../../scripts/git-hook-deploy.sh .git/hooks/post-commit

# Only deploy if backend files changed
if git diff-tree --no-commit-id --name-only -r HEAD | grep -q "^backend/"; then
    echo "🚀 Backend changes detected, deploying to server..."
    ./scripts/auto-deploy-backend.sh --once
else
    echo "ℹ️  No backend changes detected, skipping deployment"
fi


