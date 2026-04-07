#!/bin/bash

# DocVault - Start Script
# Run from project root: ./start.sh

set -e

echo "🚀 Starting DocVault..."

# ── Backend ──────────────────────────────────────────
echo ""
echo "📦 Setting up backend..."
cd backend

if [ ! -f go.sum ]; then
  echo "   → Running go mod tidy..."
  go mod tidy
fi

echo "   → Starting Go server on :8080..."
export $(cat .env | grep -v '^#' | xargs)
go run cmd/main.go &
BACKEND_PID=$!
echo "   ✓ Backend PID: $BACKEND_PID"

cd ..

# ── Frontend ─────────────────────────────────────────
echo ""
echo "🎨 Setting up frontend..."
cd frontend

if [ ! -d node_modules ]; then
  echo "   → Installing npm packages..."
  npm install
fi

echo "   → Starting React app on :3000..."
npm start &
FRONTEND_PID=$!

cd ..

echo ""
echo "✅ DocVault is running!"
echo "   Frontend → http://localhost:3000"
echo "   Backend  → http://localhost:8080"
echo "   Login    → admin / admin"
echo ""
echo "Press Ctrl+C to stop both servers."

# Cleanup on exit
trap "echo ''; echo 'Stopping servers...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
