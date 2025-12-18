#!/bin/bash
# Build script for admin app
# This script can be run directly if npm scripts fail

cd "$(dirname "$0")"

echo "Building admin app renderer..."
node build-renderer.js

if [ $? -eq 0 ]; then
  echo "✅ Build completed successfully"
else
  echo "❌ Build failed"
  exit 1
fi






