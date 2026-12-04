#!/bin/sh
set -eu

cd /app/server

echo "Applying database migrations..."
attempt=1
until npx prisma migrate deploy --schema=../prisma/schema.prisma; do
  if [ "$attempt" -ge 10 ]; then
    echo "Database migrations failed after ${attempt} attempts." >&2
    exit 1
  fi
  attempt=$((attempt + 1))
  echo "Migration attempt failed; retrying in 3s (${attempt}/10)..."
  sleep 3
done

if [ -n "${APP_DB_PASSWORD:-}" ]; then
  echo "Provisioning application role and row-level security..."
  DB_URL="${DATABASE_URL%%\?*}"
  psql "$DB_URL" -v ON_ERROR_STOP=1 \
    -v app_db_password="$APP_DB_PASSWORD" \
    -v app_db_name="${POSTGRES_DB:-asset_management}" \
    -f ../prisma/security/roles.sql
  psql "$DB_URL" -v ON_ERROR_STOP=1 -f ../prisma/security/auth.sql
  psql "$DB_URL" -v ON_ERROR_STOP=1 -f ../prisma/security/rls.sql
else
  echo "APP_DB_PASSWORD is not set; skipping RLS provisioning (development only)."
fi

echo "Starting API..."
exec node src/server.js
