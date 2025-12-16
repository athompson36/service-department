#!/bin/bash
echo "Testing AI Endpoints..."
echo ""

echo "1. Testing Master AI test endpoint (no auth):"
curl -s http://192.168.4.100:4000/api/master-ai/test
echo ""
echo ""

echo "2. Testing Master AI health endpoint (no auth):"
curl -s http://192.168.4.100:4000/api/master-ai/health
echo ""
echo ""

echo "3. Testing cost savings endpoint (with API key):"
curl -s -X GET http://192.168.4.100:4000/api/cost-savings/monthly \
  -H "x-api-key: tsd_b10f866f919a8427a271a7c12692d7a84a6ee5d90879780084e248fda1d6b862"
echo ""
echo ""

echo "4. Testing Master AI chat endpoint (with API key):"
curl -s -X POST http://192.168.4.100:4000/api/master-ai/chat \
  -H "Content-Type: application/json" \
  -H "x-api-key: tsd_b10f866f919a8427a271a7c12692d7a84a6ee5d90879780084e248fda1d6b862" \
  -d '{"messages":[{"role":"user","content":"Hello, this is a test"}]}' \
  --max-time 10
echo ""
echo ""

echo "Tests complete!"
