#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"

DB_URL="${DATABASE_URL%%\?*}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="$BACKUP_DIR/asset_management_${STAMP}.dump"

pg_dump "$DB_URL" --format=custom --no-owner --no-privileges --file="$OUT"
echo "Backup written to $OUT"

find "$BACKUP_DIR" -type f -name 'asset_management_*.dump' -mtime "+${RETENTION_DAYS}" -delete
echo "Removed backups older than ${RETENTION_DAYS} days"
