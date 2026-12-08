# KN AssetFlow Enterprise

Enterprise asset management platform built with plain JavaScript, PostgreSQL, Prisma, Express, React, and Material UI.

## Structure

- `prisma/` — schema, migrations, and security SQL (roles, auth lookup, row-level security)
- `server/` — ESM Express API with Zod validation, RBAC, tenant-scoped Prisma access, MFA, and sessions
- `client/` — React + Vite + MUI v6 + TanStack Query
- `.github/workflows/ci.yml` — unit, role, and MFA end-to-end checks

## Local development

Prerequisites: Node 24+, PostgreSQL 17+, `psql` on PATH.

```bash
# 1. Configure the server
cd server
cp .env.example .env
# set DATABASE_URL (owner) and APP_DATABASE_URL (runtime role), JWT_SECRET, MFA_ENCRYPTION_KEY
# optional: MFA_JWT_SECRET (defaults to JWT_SECRET in development) and REDIS_URL (defaults to memory)

# 2. Install and prepare the database
npm install
npm run db:generate
npm run migrate
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f ../prisma/security/roles.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f ../prisma/security/auth.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f ../prisma/security/rls.sql
npm run db:seed

# 3. Run
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev
```

The API runs on `http://localhost:5000` and the client on `http://localhost:5174`.

### Tests

```bash
cd server
npm test              # domain unit tests
npm run test:e2e      # role/permission matrix (API must be running)
npm run test:e2e:mfa  # MFA + session lifecycle (API must be running)
```

## Production (Docker Compose)

Prerequisites: Docker Engine with Compose v2 and a TLS-terminating reverse proxy in front of the web container.

```bash
cp .env.production.example .env.production
# edit .env.production: strong secrets, URL-safe passwords, real CLIENT_URL
docker compose --env-file .env.production up -d --build
```

The API container applies `prisma migrate deploy` and re-provisions the `eam_app` role plus RLS policies on every start, then serves on port 5000. Redis backs distributed rate limiting. The web container serves the built client (with a strict CSP) and proxies `/api` to the API. Publish `WEB_PORT` through your TLS proxy.

Health endpoints:

- `GET /api/health` — liveness
- `GET /api/ready` — readiness (checks the database)

### Create the first admin

Production databases are not seeded with demo users. Create the initial administrator after the stack is up:

```bash
docker compose --env-file .env.production exec \
  -e ADMIN_EMAIL=admin@yourcompany.com \
  -e ADMIN_PASSWORD='a-long-random-password' \
  -e ORG_NAME='Your Company' -e ORG_SLUG=your-company \
  api node scripts/create-admin.mjs
```

Set `ADMIN_IS_MSP=true` to make this account an MSP operator. Re-running the command resets that user's password and invalidates their sessions.

### Secrets

- `JWT_SECRET`, `MFA_ENCRYPTION_KEY`, and `MFA_JWT_SECRET` must be long random values (`openssl rand -hex 48`) and must all differ. Production refuses to start otherwise.
- `REDIS_URL` points at the Compose `redis` service; when unset, rate limiting falls back to per-process memory.
- Passwords are embedded in database URLs, so use URL-safe characters (`A-Z a-z 0-9 - _`).
- Rotate the runtime role password by changing `EAM_APP_DB_PASSWORD` and restarting the API.
- Cookies are `Secure` when `NODE_ENV=production`; always expose the app over HTTPS.

### Audit integrity

Audit entries are hash-chained per organization and the application role cannot update or delete them. Administrators can run **Verify Integrity** on the Audit Trail page (or `GET /api/audit-logs/verify`) to detect gaps, broken links, or modified records.

### Backups and restore

With the Compose stack running (database not exposed to the host):

```bash
docker compose --env-file .env.production exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > backup.dump
docker compose --env-file .env.production stop api
docker compose --env-file .env.production exec -T db sh -c 'pg_restore --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < backup.dump
docker compose --env-file .env.production start api
```

For an externally reachable database with PostgreSQL client tools:

```bash
DATABASE_URL=postgresql://... ./scripts/backup-postgres.sh
DATABASE_URL=postgresql://... ./scripts/restore-postgres.sh backups/asset_management_YYYYMMDDTHHMMSSZ.dump
```

Backups use `pg_dump --format=custom` and are pruned after `RETENTION_DAYS` (default 14). Stop the API before restoring. Restoring into a fresh cluster also requires re-running `prisma/security/roles.sql`, `auth.sql`, and `rls.sql`.

Set `TRUST_PROXY` to the number of reverse proxies in front of the API (default 1 for the bundled nginx) so client IPs and secure-cookie detection are correct.
