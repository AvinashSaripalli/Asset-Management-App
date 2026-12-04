import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } },
});

function required(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
  return value;
}

async function main() {
  const email = required('ADMIN_EMAIL').toLowerCase().trim();
  const password = required('ADMIN_PASSWORD');
  const name = process.env.ADMIN_NAME || 'Administrator';
  const orgName = process.env.ORG_NAME || 'AssetFlow HQ';
  const orgSlug = (process.env.ORG_SLUG || 'assetflow-hq').toLowerCase().trim();
  const currency = process.env.CURRENCY || 'INR';

  if (password.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters');
    process.exit(1);
  }

  const organization = await prisma.organization.upsert({
    where: { slug: orgSlug },
    update: { name: orgName, currency },
    create: { name: orgName, slug: orgSlug, currency, isInternal: true },
  });

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      password: passwordHash,
      role: 'ADMIN',
      isOperator: true,
      status: 'ACTIVE',
      organizationId: organization.id,
      failedLoginAttempts: 0,
      lockedUntil: null,
      tokenVersion: { increment: 1 },
    },
    create: {
      name,
      email,
      password: passwordHash,
      role: 'ADMIN',
      isOperator: true,
      isMspOperator: process.env.ADMIN_IS_MSP === 'true',
      status: 'ACTIVE',
      organizationId: organization.id,
    },
  });

  console.log(`Admin ready: ${user.email} (${user.role}) in ${organization.name} [${organization.slug}]`);
  console.log('Existing sessions for this user were invalidated, if any.');
}

main()
  .catch((error) => {
    console.error('Failed to create admin:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
