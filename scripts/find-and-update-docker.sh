#!/bin/bash
# Commands to run from fs-dev server to find project and update Docker on 192.168.4.100

echo "=== Step 1: Find project directory on 192.168.4.100 ==="
echo ""
echo "Run this command:"
echo "ssh andrew@192.168.4.100 'find ~ /opt /home -maxdepth 3 -type d -name \"*service*\" 2>/dev/null'"
echo ""
echo "=== Step 2: Check Docker containers ==="
echo ""
echo "Run this command:"
echo "ssh andrew@192.168.4.100 'docker ps -a'"
echo ""
echo "=== Step 3: Update Docker containers ==="
echo ""
echo "After finding the project directory, run:"
echo "ssh andrew@192.168.4.100 'cd /path/to/service-departmen && docker-compose down && docker pull postgres:16-alpine && docker pull node:20-alpine && docker pull nginx:alpine && docker-compose build --no-cache --pull && docker-compose up -d && docker-compose ps'"
echo ""

