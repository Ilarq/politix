#!/bin/bash

# Script to seed comments for all articles
# Usage: ./seed-comments.sh [production|local]

ENVIRONMENT=${1:-production}

if [ "$ENVIRONMENT" = "production" ]; then
  URL="https://www.debatepolitix.com/api/seed-comments"
else
  URL="http://localhost:3000/api/seed-comments"
fi

echo "🌱 Starting comment seeding on $ENVIRONMENT..."
echo "📡 Calling: POST $URL"
echo ""

response=$(curl -X POST "$URL" -w "\n%{http_code}" -s)

http_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | sed '$d')

echo "Response Code: $http_code"
echo ""
echo "Response Body:"
echo "$body" | jq '.' 2>/dev/null || echo "$body"

if [ "$http_code" = "200" ]; then
  echo ""
  echo "✅ Seeding completed successfully!"
else
  echo ""
  echo "❌ Seeding failed with HTTP $http_code"
  exit 1
fi






