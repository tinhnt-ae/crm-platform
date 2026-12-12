#!/usr/bin/env bash
# Mode A: run PostgreSQL and the backend, both in Docker.
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose --profile full up --build "$@"
