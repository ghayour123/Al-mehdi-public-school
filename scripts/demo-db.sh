#!/usr/bin/env bash
# (Re)creates a disposable demo or test database and fills it with fictional data.
# usage: bash scripts/demo-db.sh [almehdi_demo|almehdi_test]
set -euo pipefail
cd "$(dirname "$0")/.."
NAME="${1:-almehdi_demo}"
[[ "$NAME" =~ _(demo|test)$ ]] || { echo "Name must end in _demo or _test"; exit 1; }
bash scripts/db.sh start >/dev/null
BIN="${PG_BIN:-$(ls -d /usr/local/opt/postgresql@16/bin /opt/homebrew/opt/postgresql@16/bin 2>/dev/null | head -1 || true)}"
"$BIN/dropdb" --if-exists --force -h 127.0.0.1 -p 5439 -U almehdi "$NAME"
"$BIN/createdb" -h 127.0.0.1 -p 5439 -U almehdi "$NAME"
export DATABASE_URL="postgresql://almehdi@127.0.0.1:5439/$NAME"
npx prisma migrate deploy >/dev/null
SUPER_ADMIN_PASSWORD="Demo-pass-2026" SUPER_ADMIN_USERNAME=superadmin npx tsx prisma/seed.ts
npx tsx prisma/demo.ts
