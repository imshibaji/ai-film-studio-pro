#!/usr/bin/env bash
set -euo pipefail

# One-click End-to-End Test Launcher for macOS / Linux
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is not installed or not in PATH."
  exit 1
fi

echo "Running AI Film Studio Pro End-to-End Tests..."
node scripts/run-tests.mjs --json "$@"
