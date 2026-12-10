#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"
echo "Running read-only smoke test against $BASE_URL"
BASE_URL="$BASE_URL" node "$(dirname "$0")/smoke.mjs"
