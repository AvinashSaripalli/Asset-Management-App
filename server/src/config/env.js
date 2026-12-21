import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const WEAK_SECRETS = [
  'secret',
  'changeme',
  'change-me',
  'replace-with',
  'example',
  'placeholder',
  'password',
  'assetflow-enterprise-secret',
];

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  APP_DATABASE_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  MFA_ENCRYPTION_KEY: z.string().min(32, 'MFA_ENCRYPTION_KEY must be at least 32 characters').optional(),
  MFA_JWT_SECRET: z.string().min(32, 'MFA_JWT_SECRET must be at least 32 characters').optional(),
  MFA_ISSUER: z.string().default('AssetFlow'),
  CLIENT_URL: z.string().default('http://localhost:5174'),
  AGENT_PUBLIC_URL: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  REDIS_URL: z.string().url('REDIS_URL must be a valid redis:// URL').optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(` - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const allowedOrigins = env.CLIENT_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// The MFA challenge token and TOTP-secret encryption key must never share the
// session-signing secret: compromising one must not compromise the other.
export const mfaTokenSecret = env.MFA_JWT_SECRET || env.JWT_SECRET;

if (isProduction) {
  if (WEAK_SECRETS.some((weak) => env.JWT_SECRET.toLowerCase().includes(weak))) {
    console.error('Refusing to start: JWT_SECRET looks weak or is a known placeholder.');
    process.exit(1);
  }
  if (!env.MFA_ENCRYPTION_KEY) {
    console.error('Refusing to start: MFA_ENCRYPTION_KEY is required in production.');
    process.exit(1);
  }
  if (env.MFA_ENCRYPTION_KEY === env.JWT_SECRET) {
    console.error('Refusing to start: MFA_ENCRYPTION_KEY must differ from JWT_SECRET.');
    process.exit(1);
  }
  if (!env.MFA_JWT_SECRET) {
    console.error('Refusing to start: MFA_JWT_SECRET is required in production.');
    process.exit(1);
  }
  if (env.MFA_JWT_SECRET === env.JWT_SECRET) {
    console.error('Refusing to start: MFA_JWT_SECRET must differ from JWT_SECRET.');
    process.exit(1);
  }
  for (const [name, value] of [
    ['MFA_ENCRYPTION_KEY', env.MFA_ENCRYPTION_KEY],
    ['MFA_JWT_SECRET', env.MFA_JWT_SECRET],
  ]) {
    if (WEAK_SECRETS.some((weak) => value.toLowerCase().includes(weak))) {
      console.error(`Refusing to start: ${name} looks weak or is a known placeholder.`);
      process.exit(1);
    }
  }
}
