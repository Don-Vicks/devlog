#!/usr/bin/env bash
set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

cleanup() {
  for pid in "$VITE_PID" "$TSC_PID"; do
    [ -n "$pid" ] && kill "$pid" 2>/dev/null && wait "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT

cd "$ROOT"

if lsof -i :5173 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 5173 is already in use. Stop whatever is running there and try again." >&2
  exit 1
fi

echo "▸ Building core..."
npm run build -w @devlog/core --silent

echo "▸ Watching core for changes..."
npm run watch -w @devlog/core -- --preserveWatchOutput &
TSC_PID=$!

echo "▸ Building dashboard (initial)..."
npm run build -w @devlog/dashboard --silent

echo "▸ Starting Vite dev server on :5173..."
npm run dev -w @devlog/dashboard --silent &
VITE_PID=$!

echo "▸ Waiting for Vite..."
while ! lsof -i :5173 -P 2>/dev/null | grep -q LISTEN; do
  sleep 0.3
done

echo "▸ Building electron..."
npm run build -w @devlog/electron

echo "▸ Preparing SQLite for Electron..."
node "$ROOT/scripts/electron-native.cjs"

echo "▸ Launching Electron..."
npx electron "$ROOT/packages/electron"
