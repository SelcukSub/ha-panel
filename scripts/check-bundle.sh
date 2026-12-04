#!/usr/bin/env bash
# Fails the build if the dev token (or any JWT-like string) ended up in dist/.
set -euo pipefail
cd "$(dirname "$0")/.."
TOKEN=$(grep -E '^HA_TOKEN=' .env 2>/dev/null | cut -d= -f2- || true)
if [ -n "${TOKEN}" ] && grep -rqF "${TOKEN}" dist; then
  echo "ERROR: dev token found in dist/ — aborting" >&2
  exit 1
fi
if grep -rqE 'eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.' dist; then
  echo "ERROR: JWT-like string found in dist/ — aborting" >&2
  exit 1
fi
echo "bundle clean"
