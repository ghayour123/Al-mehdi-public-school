#!/usr/bin/env bash
# Project-local PostgreSQL for development (data in .pgdata, port 5439). Does not touch system databases.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="${PG_BIN:-$(ls -d /usr/local/opt/postgresql@16/bin /opt/homebrew/opt/postgresql@16/bin 2>/dev/null | head -1 || true)}"
DATA="$PWD/.pgdata"
case "${1:-start}" in
  start)
    [ -d "$DATA" ] || "$BIN/initdb" -D "$DATA" -U almehdi --auth=trust -E UTF8 >/dev/null
    "$BIN/pg_ctl" -D "$DATA" status >/dev/null 2>&1 || "$BIN/pg_ctl" -D "$DATA" -l "$DATA/server.log" -o "-p 5439 -h 127.0.0.1 -k ''" -w start
    "$BIN/createdb" -h 127.0.0.1 -p 5439 -U almehdi almehdi 2>/dev/null || true
    echo "PostgreSQL ready on 127.0.0.1:5439" ;;
  stop) "$BIN/pg_ctl" -D "$DATA" stop ;;
  *) echo "usage: db.sh start|stop"; exit 1 ;;
esac
