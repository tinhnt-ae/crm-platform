#!/usr/bin/env bash
# Mode B: start only PostgreSQL in Docker. Run the backend locally with: cd backend && ./gradlew bootRun
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose up -d --wait db
