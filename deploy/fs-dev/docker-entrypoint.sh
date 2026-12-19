#!/bin/sh
set -e

echo "[service-department] Starting fs-dev container bootstrap..."

if [ -n "$DATABASE_URL" ]; then
  echo "[service-department] Syncing Prisma schema to PostgreSQL..."
  npx prisma db push --skip-generate

  if [ "${SEED_ON_BOOT:-true}" = "true" ]; then
    echo "[service-department] Running idempotent seed check..."
    npx ts-node --transpile-only prisma/seed.ts || echo "[service-department] Seed skipped or already populated"
  fi
fi

echo "[service-department] Launching Service Department API + Admin Web UI on port ${PORT:-4000}..."
exec ./node_modules/.bin/ts-node --transpile-only src/index.ts
