DROP FUNCTION IF EXISTS auth_lookup_user(text);

CREATE OR REPLACE FUNCTION auth_lookup_user(p_email text)
RETURNS TABLE (
  id text,
  "organizationId" text,
  "organizationName" text,
  "organizationSlug" text,
  "organizationCurrency" text,
  name text,
  email text,
  password text,
  role text,
  "isOperator" boolean,
  "isMspOperator" boolean,
  department text,
  designation text,
  status text,
  "tokenVersion" integer,
  "failedLoginAttempts" integer,
  "lockedUntil" timestamp(3),
  "lastLoginAt" timestamp(3),
  "mfaEnabled" boolean
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    u.id,
    u."organizationId",
    o.name,
    o.slug,
    o.currency,
    u.name,
    u.email,
    u.password,
    u.role::text,
    u."isOperator",
    u."isMspOperator",
    u.department,
    u.designation,
    u.status::text,
    u."tokenVersion",
    u."failedLoginAttempts",
    u."lockedUntil",
    u."lastLoginAt",
    u."mfaEnabled"
  FROM "User" u
  JOIN "Organization" o ON o.id = u."organizationId"
  WHERE u.email = lower(btrim(p_email))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION auth_lookup_user(text) TO eam_app;
