#!/usr/bin/env bash
# Writes backups/backup-YYYYMMDD-HHMMSS.tar.gz containing the database dump and uploaded files.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then DATABASE_URL=$(grep -E '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"'); fi
BIN="${PG_BIN:-$(ls -d /usr/local/opt/postgresql@16/bin /opt/homebrew/opt/postgresql@16/bin /usr/lib/postgresql/16/bin 2>/dev/null | head -1 || true)}"
DUMP="${BIN:+$BIN/}pg_dump"
STORE="${STORAGE_DIR:-./storage}"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p backups "$STORE"
"$DUMP" --format=custom --file="$TMP/database.dump" "${DATABASE_URL%%\?*}"
cp -R "$STORE" "$TMP/storage"
OUT="backups/backup-$(date +%Y%m%d-%H%M%S).tar.gz"
tar -czf "$OUT" -C "$TMP" database.dump storage
echo "$OUT"
