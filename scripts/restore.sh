#!/usr/bin/env bash
# Usage: RESTORE_URL=postgresql://... bash scripts/restore.sh backups/backup-XXXX.tar.gz
# Replaces the contents of the target database and storage folder. Stop the application first.
set -euo pipefail
cd "$(dirname "$0")/.."
FILE="${1:?backup file required}"
: "${RESTORE_URL:?set RESTORE_URL to the database to overwrite}"
STORE="${STORAGE_DIR:-./storage}"
BIN="${PG_BIN:-$(ls -d /usr/local/opt/postgresql@16/bin /opt/homebrew/opt/postgresql@16/bin /usr/lib/postgresql/16/bin 2>/dev/null | head -1 || true)}"
read -r -p "Overwrite database and $STORE from $FILE? Type RESTORE: " ok
[ "$ok" = "RESTORE" ] || { echo "Cancelled."; exit 1; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
tar -xzf "$FILE" -C "$TMP"
"${BIN:+$BIN/}pg_restore" --clean --if-exists --no-owner --single-transaction --dbname="$RESTORE_URL" "$TMP/database.dump"
if [ -d "$STORE" ]; then mv "$STORE" "$STORE.before-restore-$(date +%s)"; fi
cp -R "$TMP/storage" "$STORE"
echo "Restore complete. The previous files were kept beside $STORE."
