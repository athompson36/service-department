#!/usr/bin/env bash
set -euo pipefail

# Sync and deploy Service Department to fs-dev in Docker behind FS-Tech Beta Access.
# Usage: bash deploy/fs-dev/deploy.sh [ssh-host] [remote-dir]

SSH_HOST="${1:-fs-dev}"
REMOTE_DIR="${2:-/home/andrew/service-department-deploy}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

echo "==> Preparing remote directory ${SSH_HOST}:${REMOTE_DIR}"
ssh "${SSH_HOST}" "mkdir -p '${REMOTE_DIR}'"

echo "==> Syncing clean project source to ${SSH_HOST}:${REMOTE_DIR}"
rsync -az --delete \
  --exclude '.git' \
  --exclude 'node_modules' \
  --exclude '*/node_modules' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude '*/.env' \
  --exclude '*/.env.*' \
  --exclude '*.bak' \
  --exclude '*.backup' \
  --exclude '*.sql' \
  --exclude '*.key' \
  --exclude '*.pem' \
  --exclude 'API_KEY.txt' \
  --exclude 'openAI API keys.txt' \
  --exclude 'rod-vpn.txt' \
  --exclude 'backups' \
  --exclude 'context-docs' \
  --exclude 'admin-app-MacOS' \
  --exclude 'admin-app-iPadOS' \
  --exclude 'mobile' \
  --exclude 'mobile-app-iOS' \
  --exclude 'admin-app/dist' \
  --exclude 'admin-app/test-results' \
  --exclude 'admin-app/playwright-report' \
  --exclude 'backend/dist' \
  --exclude 'backend/coverage' \
  --exclude 'backend/uploads' \
  --exclude 'backend/logs' \
  "${REPO_ROOT}/" "${SSH_HOST}:${REMOTE_DIR}/"

echo "==> Ensuring secrets .env exists on ${SSH_HOST}"
ssh "${SSH_HOST}" "bash -s" <<EOF
set -euo pipefail
cd '${REMOTE_DIR}'
if [ ! -f .env ]; then
  PG_PASS=\$(openssl rand -hex 24)
  JWT_SEC=\$(openssl rand -hex 32)
  ENC_KEY=\$(openssl rand -hex 32)
  cat > .env <<ENVFILE
POSTGRES_USER=service_dept
POSTGRES_PASSWORD=\${PG_PASS}
POSTGRES_DB=service_department
POSTGRES_HOST_PORT=5435
SERVICE_DEPT_PORT=4010
JWT_SECRET=\${JWT_SEC}
ENCRYPTION_KEY=\${ENC_KEY}
SEED_ON_BOOT=true
FRONTEND_URL=https://service-department.fs-tech.io
CORS_ORIGIN=https://service-department.fs-tech.io,https://fs-tech.io,https://fs-dev.tail824ab1.ts.net:8449,http://192.168.4.100:4010,http://192.168.4.101:4010,http://localhost:4010
BETA_ACCESS_ENABLED=true
BETA_ACCESS_API_URL=http://fs-tech-website:4100
BETA_ACCESS_PUBLIC_URL=https://fs-tech.io
BETA_ACCESS_COOKIE_NAME=sd_fstech_session
BETA_ACCESS_REQUIRE_ACTIVE_BETA=true
BETA_ACCESS_DEFAULT_APP_ROLE=admin
OPENAI_API_KEY=
EMAIL_FROM=Service Department <noreply@fs-tech.io>
ENVFILE
  chmod 600 .env
  echo "Generated fresh .env with chmod 600."
else
  echo "Using existing .env on ${SSH_HOST}."
fi

docker compose -f docker-compose.fs-dev.yml up -d --build
docker compose -f docker-compose.fs-dev.yml ps
EOF

echo "==> Deploy complete!"
