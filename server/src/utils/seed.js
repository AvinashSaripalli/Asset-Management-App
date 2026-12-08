import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';

const prisma = new PrismaClient();

// Standard equipment categories created for every organization on seed.
// Existing categories are left untouched (upsert with empty update).
const DEFAULT_CATEGORIES = [
  { name: 'Laptop', code: 'LAPTOP', usefulLifeYears: 4, salvagePercent: 5 },
  { name: 'Desktop', code: 'DESKTOP', usefulLifeYears: 5, salvagePercent: 5 },
  { name: 'Mac', code: 'MAC', usefulLifeYears: 4, salvagePercent: 5 },
  { name: 'Monitor', code: 'MONITOR', usefulLifeYears: 5, salvagePercent: 5 },
  { name: 'Mouse', code: 'MOUSE', usefulLifeYears: 3, salvagePercent: 0 },
  { name: 'Keyboard', code: 'KEYBRD', usefulLifeYears: 3, salvagePercent: 0 },
  { name: 'Phone', code: 'PHONE', usefulLifeYears: 3, salvagePercent: 5 },
  { name: 'Tablet', code: 'TABLET', usefulLifeYears: 3, salvagePercent: 5 },
  { name: 'TV', code: 'TV', usefulLifeYears: 6, salvagePercent: 5 },
  { name: 'Headset', code: 'HEADSET', usefulLifeYears: 3, salvagePercent: 0 },
  { name: 'Printer', code: 'PRINTER', usefulLifeYears: 5, salvagePercent: 5 },
  { name: 'Docking Station', code: 'DOCK', usefulLifeYears: 4, salvagePercent: 5 },
  { name: 'Webcam', code: 'WEBCAM', usefulLifeYears: 3, salvagePercent: 0 },
  { name: 'Router', code: 'ROUTER', usefulLifeYears: 5, salvagePercent: 5 },
  { name: 'Server', code: 'SERVER', usefulLifeYears: 6, salvagePercent: 5 },
];

export async function seed() {
  // 1️⃣ System user that will be the requestor for every scan-driven approval request
  const systemEmail = 'scan@local.asset';
  let sys = await prisma.user.findUnique({ where: { email: systemEmail } });
  if (!sys) {
    const password = await bcrypt.hash('ScanUser2025!', 10);
    sys = await prisma.user.create({
      data: {
        organizationId: 'org-demo',        // will be overwritten by real org on migration
        email: systemEmail,
        name: 'System (Scan)',
        role: 'ADMIN',                     // broad role – we filter by action‑based RBAC later
        isOperator: true,
        mfaEnabled: false,
      },
    });
    console.log('✅ System user created:', sys.id);
  } else {
    console.log('ℹ️ System user already exists:', sys.id);
  }

  // 2️⃣ Seed approval policies for all four subject types (procure, return, repair, dispose)
  const existing = await prisma.approvalPolicy.count();
  if (existing === 0) {
    await prisma.approvalPolicy.createMany({
      data: [
        // ---------- PROCUREMENT ----------
        {
          name: 'Procurement > $10k',
          description: 'Assets over $10k need CFO + Security sign‑off',
          subjectType: 'PROCUREMENT',
          isActive: true,
          conditions: JSON.stringify({ maxAmount: 10000, approverRoles: ['CFO', 'SECURITY_MANAGER'] }),
        },
        {
          name: 'Procurement ≤ $10k',
          description: 'Low‑cost assets auto‑approve',
          subjectType: 'PROCUREMENT',
          isActive: true,
          conditions: JSON.stringify({ maxAmount: 10000, approverRoles: [] }),
        },

        // ---------- RETURN ----------
        {
          name: 'Return > $10k',
          description: 'High‑value returns need CFO + Security',
          subjectType: 'RETURN',
          isActive: true,
          conditions: JSON.stringify({ maxAmount: 10000, approverRoles: ['CFO', 'SECURITY_MANAGER'] }),
        },
        {
          name: 'Return ≤ $10k',
          description: 'Low‑cost returns auto‑approve',
          subjectType: 'RETURN',
          isActive: true,
          conditions: JSON.stringify({ maxAmount: 10000, approverRoles: [] }),
        },

        // ---------- REPAIR ----------
        {
          name: 'Repair > $5k',
          description: 'Expensive repairs need Maintenance Lead + Finance',
          subjectType: 'REPAIR',
          isActive: true,
          conditions: JSON.stringify({ maxAmount: 5000, approverRoles: ['MAINTENANCE_LEAD', 'FINANCE'] }),
        },
        {
          name: 'Repair ≤ $5k',
          description: 'Cheap repairs auto‑approve',
          subjectType: 'REPAIR',
          isActive: true,
          conditions: JSON.stringify({ maxAmount: 5000, approverRoles: [] }),
        },

        // ---------- DISPOSAL ----------
        {
          name: 'Disposal > $20k',
          description: 'Costly disposals need CFO + Security + Compliance',
          subjectType: 'DISPOSAL',
          isActive: true,
          conditions: JSON.stringify({ maxAmount: 20000, approverRoles: ['CFO', 'SECURITY_MANAGER', 'COMPLIANCE_OFFICER'] }),
        },
        {
          name: 'Disposal ≤ $20k',
          description: 'Cheap disposals auto‑approve',
          subjectType: 'DISPOSAL',
          isActive: true,
          conditions: JSON.stringify({ maxAmount: 20000, approverRoles: [] }),
        },
      ],
    });
    console.log('✅ Approval policies seeded');
  } else {
    console.log('ℹ️ Approval policies already exist');
  }

  // 3️⃣ Default equipment categories for every organization (idempotent – safe to re-run)
  const organizations = await prisma.organization.findMany({ select: { id: true, name: true } });
  if (organizations.length === 0) {
    console.log('⚠️ No organization found – categories were not seeded');
  } else {
    for (const org of organizations) {
      for (const cat of DEFAULT_CATEGORIES) {
        await prisma.category.upsert({
          where: { organizationId_code: { organizationId: org.id, code: cat.code } },
          update: {},
          create: { ...cat, organizationId: org.id },
        });
      }
    }
    console.log(`✅ ${DEFAULT_CATEGORIES.length} default categories ready for ${organizations.length} organization(s)`);
  }

  await prisma.$disconnect();
}

// Run directly?
const isMain = process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) seed().catch(console.error);