#!/bin/bash
# Setup Auto-Deploy Tools
# This script sets up git hooks and installs dependencies for auto-deployment

set -e

echo "🔧 Setting up auto-deploy tools..."

# Check if we're in a git repository
if [ ! -d .git ]; then
    echo "❌ Not a git repository. Auto-deploy requires git."
    exit 1
fi

# Create hooks directory if it doesn't exist
mkdir -p .git/hooks

# Install post-commit hook
if [ ! -f .git/hooks/post-commit ]; then
    echo "📝 Installing post-commit hook..."
    ln -sf ../../scripts/git-hook-deploy.sh .git/hooks/post-commit
    chmod +x .git/hooks/post-commit
    echo "✅ Post-commit hook installed"
else
    echo "ℹ️  Post-commit hook already exists"
fi

# Install pre-push hook (optional - more conservative)
read -p "Install pre-push hook? (deploys before pushing) [y/N]: " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    if [ ! -f .git/hooks/pre-push ]; then
        echo "📝 Installing pre-push hook..."
        ln -sf ../../scripts/git-hook-deploy.sh .git/hooks/pre-push
        chmod +x .git/hooks/pre-push
        echo "✅ Pre-push hook installed"
    else
        echo "ℹ️  Pre-push hook already exists"
    fi
fi

# Check for file watcher dependencies
echo ""
echo "📦 Checking file watcher dependencies..."

if command -v fswatch &> /dev/null; then
    echo "✅ fswatch found (macOS)"
elif command -v inotifywait &> /dev/null; then
    echo "✅ inotifywait found (Linux)"
else
    echo "⚠️  No file watcher found"
    echo "   Install fswatch for macOS: brew install fswatch"
    echo "   Install inotify-tools for Linux: sudo apt-get install inotify-tools"
fi

echo ""
echo "✅ Auto-deploy setup complete!"
echo ""
echo "Usage:"
echo "  ./scripts/auto-deploy-backend.sh --once    # Deploy once"
echo "  ./scripts/auto-deploy-backend.sh --watch   # Watch for changes and auto-deploy"
echo ""
echo "Git hooks will automatically deploy on commit/push if backend files change."


