-- Provisions the non-superuser application role used by the API at runtime.
-- Production must pass -v app_db_password=...; local/CI fall back to the dev password.
\if :{?app_db_password}
\else
  \set app_db_password eam_app_local_dev_pw
\endif

\if :{?app_db_name}
\else
  \set app_db_name asset_management
\endif

SELECT format(
  'CREATE ROLE eam_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L',
  :'app_db_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eam_app')
\gexec

SELECT format('ALTER ROLE eam_app WITH LOGIN PASSWORD %L', :'app_db_password')
\gexec

SELECT format('GRANT CONNECT ON DATABASE %I TO eam_app', :'app_db_name')
\gexec

GRANT USAGE ON SCHEMA public TO eam_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO eam_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO eam_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO eam_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO eam_app;

-- Audit records are append-only for the application role: even a compromised API
-- process cannot rewrite or delete history. The hash chain makes edits detectable.
REVOKE UPDATE, DELETE ON "AuditLog" FROM eam_app;

-- Decisions are immutable evidence of who approved what and when.
REVOKE UPDATE, DELETE ON "ApprovalDecision" FROM eam_app;
