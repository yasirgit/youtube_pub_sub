#!/bin/bash

# Test script for the YouTube Pub/Sub system
echo "🧪 Testing YouTube Pub/Sub System Demo"

# Wait for server to start
echo "⏳ Waiting for server to start..."
sleep 5

# Test health endpoint
echo "🔍 Testing health endpoint..."
curl -s http://localhost:3000/health | jq '.'

# Test metrics endpoint
echo "📊 Testing metrics endpoint..."
curl -s http://localhost:3000/metrics | jq '.'

# Subscribe a user to the demo channel
echo "👤 Subscribing user to demo channel..."
curl -s -X POST http://localhost:3000/channels/channel-42/subscribe \
  -H "Content-Type: application/json" \
  -d '{"userId": "demo-user-1"}' \
  -w "\nHTTP Status: %{http_code}\n"

# Upload a video (this will trigger notifications to all 5,000 subscribers)
echo "🎥 Uploading demo video..."
curl -s -X POST http://localhost:3000/channels/channel-42/videos \
  -H "Content-Type: application/json" \
  -d '{"title": "Event-Driven Architecture Deep Dive", "description": "Learn about EDA patterns and implementation"}' \
  -w "\nHTTP Status: %{http_code}\n" | jq '.'

# Wait for processing
echo "⏳ Waiting for notification processing..."
sleep 10

# Check metrics again to see the results
echo "📊 Final metrics after video upload..."
curl -s http://localhost:3000/metrics | jq '.'

echo "✅ Demo test completed!"
