#!/bin/bash
# Find project directory on 192.168.4.100
# Run this from fs-dev server

echo "🔍 Finding project directory on 192.168.4.100..."
echo ""

# Find docker-compose files
echo "Searching for docker-compose.yml files:"
ssh andrew@192.168.4.100 'find ~ /home -maxdepth 5 -name "docker-compose.yml" 2>/dev/null'

echo ""
echo "Searching for service-department directories:"
ssh andrew@192.168.4.100 'find ~ /home -maxdepth 4 -type d -name "*service*" 2>/dev/null'

echo ""
echo "Checking current Docker containers:"
ssh andrew@192.168.4.100 'docker ps -a'

