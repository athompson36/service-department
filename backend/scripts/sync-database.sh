#!/bin/bash
# Sync Database Schema
# This script syncs the Prisma schema with the database

set -e

echo "🔄 Syncing database schema..."

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
    echo "❌ Error: DATABASE_URL environment variable is not set"
    echo "Please set it in your .env file or export it:"
    echo "  export DATABASE_URL='postgresql://user:password@host:port/database'"
    exit 1
fi

# Navigate to backend directory
cd "$(dirname "$0")/.." || exit 1

echo "📦 Generating Prisma Client..."
npx prisma generate

echo "🔍 Checking migration status..."
npx prisma migrate status || echo "⚠️  Migration status check failed, continuing..."

echo "🚀 Pushing schema to database..."
npx prisma db push --accept-data-loss

echo "✅ Database schema synced successfully!"
echo ""
echo "📊 Verifying schema..."
npx prisma validate

echo ""
echo "✨ Done! Your database is now in sync with the Prisma schema."


