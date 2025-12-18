#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="/Users/andrew/Documents/fs-tech/the-service-department-app"
cd "$REPO_ROOT"

echo "Repo: $(pwd)"
echo

if ! command -v git >/dev/null 2>&1; then
  echo "ERROR: git is not installed or not on PATH."
  exit 1
fi

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
echo "Current branch: $BRANCH"
echo

echo "=== git status (before) ==="
git status
echo

echo "=== git add . ==="
git add .
echo

if git diff --cached --quiet; then
  echo "No staged changes. Nothing to commit."
else
  echo "=== git commit ==="
  git commit -m "Fix UI: Add button visibility, build script, and comprehensive audit" \
    -m "- Fixed build script entry point (src/App.jsx)" \
    -m "- Fixed CSS styles for page headers and Add buttons" \
    -m "- Added missing page-header styles to MaterialsPage" \
    -m "- Created comprehensive UI audit document" \
    -m "- Created dependency audit document" \
    -m "- Created Docker troubleshooting guide"
  echo
fi

echo "=== git push ==="
git push -u origin "$BRANCH"
echo

echo "Done."






