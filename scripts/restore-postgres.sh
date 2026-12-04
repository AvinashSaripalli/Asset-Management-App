#!/usr/bin/env bash
set -euo pipefail

FILE="${1:-}"
if [ -z "$FILE" ]; then
  echo "Usage: $0 <backup.dump>" >&2
  exit 1
fi
if [ ! -f "$FILE" ]; then
  echo "Backup file not found: $FILE" >&2
  exit 1
fi

: "${DATABASE_URL:?DATABASE_URL is required}"
DB_URL="${DATABASE_URL%%\?*}"

echo "Restoring $FILE into the database referenced by DATABASE_URL."
echo "Stop the API first; this drops and recreates existing objects."
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DB_URL" "$FILE"
echo "Restore complete. Re-run roles.sql, auth.sql, and rls.sql if restoring into a fresh cluster."
