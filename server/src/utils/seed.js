import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { ensureDefaultPolicies } from '../domain/approvalPolicy.js';

const prisma = new PrismaClient();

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
  // 1. Organizations (Internal + Sample Client for Multi-Org)
  const internalOrg = await prisma.organization.upsert({
    where: { slug: 'kn-advisors' },
    update: {},
    create: {
      name: 'KN Advisors Private Limited',
      slug: 'kn-advisors',
      isInternal: true,
      plan: 'ENTERPRISE',
      currency: 'INR',
    },
  });

  const clientOrg = await prisma.organization.upsert({
    where: { slug: 'aaroghya-dist' },
    update: {},
    create: {
      name: 'Aaroghya Distribution Pvt Ltd',
      slug: 'aaroghya-dist',
      isInternal: false,
      plan: 'MSP_CLIENT',
      currency: 'INR',
    },
  });

  // 2. Operational Stakeholders (Logins)
  const operators = [
    { name: 'Avinash S', email: 'avinashs@knadvisors.pro', pass: 'Admin@123', role: 'ADMIN', designation: 'Asset Governance Lead', isMspOperator: true },
    { name: 'IT Support', email: 'itsupport@knadvisors.pro', pass: 'It@12345', role: 'IT', designation: 'IT Infrastructure Lead', isMspOperator: true },
    { name: 'Avinash Saripalli', email: 'avinashsaripalli2000@gmail.com', pass: 'Hr@12345', role: 'HR', designation: 'People Operations', isMspOperator: false },
    { name: 'Prince Avinash', email: 'princeavinash2000@gmail.com', pass: 'Finance@123', role: 'FINANCE', designation: 'Finance Controller', isMspOperator: false },
    { name: 'Sathish M', email: 'sathishm@knadvisors.pro', pass: 'Manager@123', role: 'MANAGER', designation: 'Operations Manager', isMspOperator: true },
  ];

  let adminUser = null;
  for (const op of operators) {
    const hashedPassword = await bcrypt.hash(op.pass, 10);
    const user = await prisma.user.upsert({
      where: { email: op.email },
      update: { password: hashedPassword, isOperator: true, isMspOperator: op.isMspOperator, mfaEnabled: false },
      create: {
        organizationId: internalOrg.id,
        name: op.name,
        email: op.email,
        password: hashedPassword,
        role: op.role,
        isOperator: true,
        isMspOperator: op.isMspOperator,
        designation: op.designation,
        department: op.role,
        employeeId: `OP-${op.role}`,
      },
    });
    if (op.role === 'ADMIN') adminUser = user;
  }

  // 3. System user for scan-driven requests
  const systemEmail = 'scan@local.asset';
  let sys = await prisma.user.findUnique({ where: { email: systemEmail } });
  if (!sys) {
    sys = await prisma.user.create({
      data: {
        organizationId: internalOrg.id,
        email: systemEmail,
        name: 'System (Scan)',
        role: 'ADMIN',
        isOperator: true,
        mfaEnabled: false,
      },
    });
  }

  // 4. Default Approval Policies for both organizations
  await ensureDefaultPolicies(prisma, internalOrg.id, adminUser?.id || sys.id);
  await ensureDefaultPolicies(prisma, clientOrg.id, adminUser?.id || sys.id);

  // 5. Employee Custodians
  const employees = [
    { name: 'Rahul Sharma', email: 'rahul.sharma@knadvisors.in', employeeId: 'EMP-101', department: 'Engineering', designation: 'Senior Developer' },
    { name: 'Priya Patel', email: 'priya.patel@knadvisors.in', employeeId: 'EMP-102', department: 'Tax & Audit', designation: 'Audit Manager' },
    { name: 'Vikram Singh', email: 'vikram.singh@knadvisors.in', employeeId: 'EMP-103', department: 'Compliance', designation: 'Company Secretary' },
    { name: 'Sneha Rao', email: 'sneha.rao@knadvisors.in', employeeId: 'EMP-104', department: 'Design', designation: 'Product Designer' },
  ];

  const createdCustodians = [];
  for (const emp of employees) {
    const c = await prisma.user.upsert({
      where: { email: emp.email },
      update: {},
      create: {
        organizationId: internalOrg.id,
        ...emp,
        role: 'EMPLOYEE',
        isOperator: false,
      },
    });
    createdCustodians.push(c);
  }

  // 6. Categories
  const categoryDefs = [
    { name: 'Laptops', code: 'LAP', depreciationMethod: 'SLM', usefulLifeYears: 3, salvagePercent: 5 },
    { name: 'Monitors', code: 'MON', depreciationMethod: 'SLM', usefulLifeYears: 5, salvagePercent: 5 },
    { name: 'Servers & Racks', code: 'SRV', depreciationMethod: 'WDV', usefulLifeYears: 6, salvagePercent: 10 },
    { name: 'Networking', code: 'NET', depreciationMethod: 'SLM', usefulLifeYears: 5, salvagePercent: 5 },
  ];

  const categories = {};
  for (const cat of categoryDefs) {
    categories[cat.code] = await prisma.category.upsert({
      where: { organizationId_code: { organizationId: internalOrg.id, code: cat.code } },
      update: {},
      create: { organizationId: internalOrg.id, ...cat },
    });
  }

  for (const org of [internalOrg, clientOrg]) {
    for (const cat of DEFAULT_CATEGORIES) {
      await prisma.category.upsert({
        where: { organizationId_code: { organizationId: org.id, code: cat.code } },
        update: {},
        create: {
          organizationId: org.id,
          name: cat.name,
          code: cat.code,
          depreciationMethod: 'SLM',
          usefulLifeYears: cat.usefulLifeYears,
          salvagePercent: cat.salvagePercent,
        },
      });
    }
  }

  const clientLaptopCat = await prisma.category.upsert({
    where: { organizationId_code: { organizationId: clientOrg.id, code: 'LAP' } },
    update: {},
    create: { organizationId: clientOrg.id, name: 'Laptops', code: 'LAP', depreciationMethod: 'SLM', usefulLifeYears: 3, salvagePercent: 5 },
  });

  // 7. Locations
  const locationDefs = [
    { name: 'Bengaluru HQ - Tech Floor', code: 'BLR-HQ', building: 'Prestige Tower', floor: '4th Floor', city: 'Bengaluru' },
    { name: 'IT Stock & Quarantine Room', code: 'IT-STORE', building: 'Prestige Tower', floor: '1st Floor', city: 'Bengaluru' },
    { name: 'Server Room B', code: 'SRV-RM-B', building: 'Prestige Tower', floor: 'Basement 1', city: 'Bengaluru' },
  ];

  const locations = {};
  for (const loc of locationDefs) {
    locations[loc.code] = await prisma.location.upsert({
      where: { organizationId_code: { organizationId: internalOrg.id, code: loc.code } },
      update: {},
      create: { organizationId: internalOrg.id, ...loc },
    });
  }

  // 8. Sample Assets
  const now = new Date();
  const in20Days = new Date(now.getTime() + 20 * 86400000);
  const in1Year = new Date(now.getTime() + 365 * 86400000);

  const assetDefs = [
    {
      assetCode: 'KA-0001',
      name: 'MacBook Pro 16" M3 Pro',
      brand: 'Apple',
      model: 'A2991',
      serialNumber: 'C02YM4A1MD6R',
      categoryId: categories.LAP.id,
      locationId: locations['BLR-HQ'].id,
      assignedToId: createdCustodians[0].id,
      status: 'ASSIGNED',
      condition: 'GOOD',
      purchasePrice: 249900,
      currentValue: 215000,
      warrantyEnd: in1Year,
      vendor: 'Imagine Enterprise',
    },
    {
      assetCode: 'KA-0002',
      name: 'ThinkPad X1 Carbon Gen 11',
      brand: 'Lenovo',
      model: '21HM',
      serialNumber: 'PF49K29A',
      categoryId: categories.LAP.id,
      locationId: locations['BLR-HQ'].id,
      assignedToId: createdCustodians[1].id,
      status: 'ASSIGNED',
      condition: 'GOOD',
      purchasePrice: 162000,
      currentValue: 135000,
      warrantyEnd: in20Days,
      vendor: 'Lenovo Direct',
    },
    {
      assetCode: 'KA-0003',
      name: 'Dell UltraSharp 27" 4K',
      brand: 'Dell',
      model: 'U2723QE',
      serialNumber: 'CN08Y421',
      categoryId: categories.MON.id,
      locationId: locations['IT-STORE'].id,
      assignedToId: null,
      status: 'AVAILABLE',
      condition: 'NEW',
      purchasePrice: 54500,
      currentValue: 54500,
      warrantyEnd: in1Year,
      vendor: 'Dell Commercial',
    },
    {
      assetCode: 'KA-0004',
      name: 'PowerEdge R750 Rack Server',
      brand: 'Dell',
      model: 'R750',
      serialNumber: '8H49X33',
      categoryId: categories.SRV.id,
      locationId: locations['SRV-RM-B'].id,
      assignedToId: null,
      status: 'AVAILABLE',
      condition: 'GOOD',
      purchasePrice: 890000,
      currentValue: 740000,
      warrantyEnd: in1Year,
      vendor: 'NetEdge Systems',
    },
    {
      assetCode: 'KA-0005',
      name: 'MacBook Air 15" M3',
      brand: 'Apple',
      model: 'A3114',
      serialNumber: 'G74K221P9',
      categoryId: categories.LAP.id,
      locationId: locations['IT-STORE'].id,
      assignedToId: null,
      status: 'AVAILABLE',
      condition: 'NEW',
      purchasePrice: 144900,
      currentValue: 144900,
      warrantyEnd: in1Year,
      vendor: 'Imagine Enterprise',
    },
    {
      assetCode: 'KA-0006',
      name: 'Cisco Catalyst 9200 Switch',
      brand: 'Cisco',
      model: 'C9200L-24P',
      serialNumber: 'JAE261019K',
      categoryId: categories.NET.id,
      locationId: locations['SRV-RM-B'].id,
      assignedToId: null,
      status: 'UNDER_REPAIR',
      condition: 'FAIR',
      purchasePrice: 215000,
      currentValue: 170000,
      warrantyEnd: in20Days,
      vendor: 'Cisco Partner',
    },
  ];

  for (const ast of assetDefs) {
    const asset = await prisma.asset.upsert({
      where: { organizationId_assetCode: { organizationId: internalOrg.id, assetCode: ast.assetCode } },
      update: {},
      create: {
        organizationId: internalOrg.id,
        tagNumber: ast.assetCode,
        purchaseDate: new Date(now.getTime() - 120 * 86400000),
        ...ast,
      },
    });

    if (ast.assignedToId && adminUser) {
      const existingEvent = await prisma.custodyEvent.findFirst({ where: { assetId: asset.id } });
      if (!existingEvent) {
        await prisma.custodyEvent.create({
          data: {
            organizationId: internalOrg.id,
            assetId: asset.id,
            userId: ast.assignedToId,
            performedById: adminUser.id,
            eventType: 'ISSUED',
            condition: 'GOOD',
            receiptNumber: `DEL-${ast.assetCode}-SEED`,
            notes: 'Initial handover seed',
          },
        });
      }
    }

    if (ast.status === 'UNDER_REPAIR' && adminUser) {
      const existingRepair = await prisma.repairTicket.findFirst({ where: { assetId: asset.id } });
      if (!existingRepair) {
        await prisma.repairTicket.create({
          data: {
            organizationId: internalOrg.id,
            assetId: asset.id,
            reportedById: adminUser.id,
            vendor: ast.vendor || 'Authorized Service Center',
            issueDescription: 'PoE port fault diagnosis & firmware inspection',
            priority: 'HIGH',
            status: 'OPEN',
            estimatedCost: 8500,
          },
        });
      }
    }
  }

  await prisma.asset.upsert({
    where: { organizationId_assetCode: { organizationId: clientOrg.id, assetCode: 'AD-0001' } },
    update: {},
    create: {
      organizationId: clientOrg.id,
      assetCode: 'AD-0001',
      tagNumber: 'AD-0001',
      name: 'HP EliteBook 840 G10',
      brand: 'HP',
      model: '840 G10',
      serialNumber: '5CG34109KL',
      categoryId: clientLaptopCat.id,
      status: 'AVAILABLE',
      condition: 'NEW',
      purchasePrice: 118000,
      currentValue: 118000,
      vendor: 'HP Business',
    },
  });

  console.log('Seed completed cleanly.');
}

const isCli = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isCli) {
  seed()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
