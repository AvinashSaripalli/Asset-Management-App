import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const KN_CATEGORIES = [
  { name: 'Laptop', description: 'Business laptops and notebooks' },
  { name: 'Desktop', description: 'Desktop computers and workstations' },
  { name: 'Mobile', description: 'Mobile phones and smartphones' },
  { name: 'Printer', description: 'Printers, scanners and MFPs' },
  { name: 'Monitor', description: 'Display monitors' },
  { name: 'TV', description: 'Television screens and displays' },
  { name: 'Tablet', description: 'Tablets and iPads' },
  { name: 'Server', description: 'Rack and tower servers' },
  { name: 'Keyboard', description: 'Keyboards' },
  { name: 'Mouse', description: 'Mice and pointing devices' },
  { name: 'Docking Station', description: 'Laptop docking stations' },
  { name: 'Network Switch', description: 'Network switches' },
  { name: 'Router', description: 'Routers' },
  { name: 'Firewall', description: 'Firewall appliances' },
  { name: 'Other', description: 'Other / miscellaneous assets' },
];

async function upsertUser({ name, email, password, role, department, designation, company = 'KNPL' }) {
  const hashed = await bcrypt.hash(password, 10);
  return prisma.user.upsert({
    where: { email },
    update: { name, role, department, designation, company },
    create: { name, email, password: hashed, role, department, designation, company },
  });
}

async function main() {
  console.log('🚀 Seeding comprehensive KN Asset Management database...');

  // 1. Users for all 5 role groups
  const admin = await upsertUser({
    name: 'Suresh Kumar (Admin)',
    email: 'admin@example.com',
    password: 'Admin@123',
    role: 'ADMIN',
    department: 'Executive IT',
    designation: 'Head of Infrastructure',
    company: 'KNPL',
  });

  const manager = await upsertUser({
    name: 'Ananya Roy (Operations Manager)',
    email: 'manager@example.com',
    password: 'Manager@123',
    role: 'MANAGER',
    department: 'Operations',
    designation: 'Operations Director',
    company: 'KNPL',
  });

  const hr = await upsertUser({
    name: 'Pooja Verma (HR Lead)',
    email: 'hr@example.com',
    password: 'Hr@12345',
    role: 'HR',
    department: 'Human Resources',
    designation: 'HR Manager',
    company: 'KNPL',
  });

  const it = await upsertUser({
    name: 'Kiran Reddy (IT Admin)',
    email: 'it@example.com',
    password: 'It@12345',
    role: 'IT',
    department: 'Information Technology',
    designation: 'Senior IT Support Specialist',
    company: 'KNPL',
  });

  const accounts = await upsertUser({
    name: 'Deepak Mehta (Finance & Accounts)',
    email: 'accounts@example.com',
    password: 'Accounts@123',
    role: 'ACCOUNTS',
    department: 'Finance & Accounts',
    designation: 'Accounts Officer',
    company: 'KNPL',
  });

  const emp1 = await upsertUser({
    name: 'Rahul Sharma',
    email: 'viewer@example.com',
    password: 'Viewer@123',
    role: 'VIEWER',
    department: 'Software Engineering',
    designation: 'Full Stack Engineer',
    company: 'KNPL',
  });

  const emp2 = await upsertUser({
    name: 'Priya Patel',
    email: 'priya.patel@example.com',
    password: 'Viewer@123',
    role: 'VIEWER',
    department: 'Marketing',
    designation: 'Marketing Lead',
    company: 'KNPL-BLR',
  });

  const emp3 = await upsertUser({
    name: 'Vikram Singh',
    email: 'vikram.singh@example.com',
    password: 'Viewer@123',
    role: 'VIEWER',
    department: 'Product Design',
    designation: 'Senior UI/UX Designer',
    company: 'KNPL-HYD',
  });

  // 2. Categories
  const categoryMap = {};
  for (const c of KN_CATEGORIES) {
    const cat = await prisma.category.upsert({
      where: { name: c.name },
      update: { description: c.description },
      create: c,
    });
    categoryMap[c.name] = cat.id;
  }

  // 3. Locations
  const loc1 = await prisma.location.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'KNPL Head Office',
      building: 'Corporate Tower A',
      floor: '4th Floor',
      room: 'IT Operations Wing',
    },
  });

  const loc2 = await prisma.location.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000002',
      name: 'KNPL Bangalore Campus',
      building: 'Tech Park Block B',
      floor: '2nd Floor',
      room: 'Engineering Lab',
    },
  });

  const loc3 = await prisma.location.upsert({
    where: { id: '00000000-0000-0000-0000-000000000003' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000003',
      name: 'KNPL Hyderabad Hub',
      building: 'Cyber Gateway',
      floor: '6th Floor',
      room: 'Product Studio',
    },
  });

  // 4. System Settings
  await prisma.systemSetting.upsert({
    where: { key: 'general_config' },
    update: {
      value: {
        defaultCurrency: 'INR',
        qrBaseUrl: 'http://localhost:5174/asset-view',
        companies: [
          { code: 'KNPL', name: 'KN Prime Limited (HQ Mumbai)' },
          { code: 'KNPL-BLR', name: 'KN Technologies Bangalore' },
          { code: 'KNPL-HYD', name: 'KN Solutions Hyderabad' },
        ],
      },
    },
    create: {
      key: 'general_config',
      value: {
        defaultCurrency: 'INR',
        qrBaseUrl: 'http://localhost:5174/asset-view',
        companies: [
          { code: 'KNPL', name: 'KN Prime Limited (HQ Mumbai)' },
          { code: 'KNPL-BLR', name: 'KN Technologies Bangalore' },
          { code: 'KNPL-HYD', name: 'KN Solutions Hyderabad' },
        ],
      },
    },
  });

  // 5. Assets across statuses and lifecycles
  const now = new Date();
  const oneYearAgo = new Date(now.getTime() - 365 * 24 * 3600 * 1000);
  const sixMonthsAgo = new Date(now.getTime() - 180 * 24 * 3600 * 1000);
  const nextMonth = new Date(now.getTime() + 25 * 24 * 3600 * 1000); // Expiring soon warranty
  const nextYear = new Date(now.getTime() + 365 * 24 * 3600 * 1000);

  const sampleAssets = [
    {
      assetCode: 'KNPL-001',
      tagNumber: 'KNPL-LAPTOP-001',
      name: 'MacBook Pro 16 M3 Max',
      company: 'KNPL',
      categoryId: categoryMap['Laptop'],
      subcategory: 'High Performance Laptop',
      brand: 'Apple',
      model: 'MacBook Pro 16" (2023)',
      serialNumber: 'C02G8990MD6R',
      status: 'ASSIGNED',
      condition: 'EXCELLENT',
      assignedTo: emp1.name,
      processor: 'Apple M3 Max 16-Core',
      ram: '64GB Unified',
      storage: '1TB NVMe SSD',
      os: 'macOS Sonoma',
      macAddress: 'F4:D4:88:5A:21:0B',
      ipAddress: '192.168.10.45',
      hostname: 'mac-rahul-knpl',
      poNumber: 'PO-2024-089',
      invoiceNumber: 'INV-APL-9981',
      vendor: 'Apple Authorized Enterprise India',
      purchasePrice: 349900.00,
      currentValue: 310000.00,
      currency: 'INR',
      purchaseDate: sixMonthsAgo,
      deliveryDate: sixMonthsAgo,
      warrantyStart: sixMonthsAgo,
      warrantyEnd: nextYear,
      accessories: ['MagSafe 140W Charger', 'Braided USB-C Cable', 'Laptop Sleeve'],
      branch: 'Corporate Tower A',
      department: 'Software Engineering',
      locationId: loc1.id,
      createdBy: admin.id,
    },
    {
      assetCode: 'KNPL-002',
      tagNumber: 'KNPL-LAPTOP-002',
      name: 'Dell XPS 15 9530',
      company: 'KNPL',
      categoryId: categoryMap['Laptop'],
      subcategory: 'Developer Laptop',
      brand: 'Dell',
      model: 'XPS 15 9530 OLED',
      serialNumber: '8FKG912',
      status: 'AVAILABLE',
      condition: 'NEW',
      processor: 'Intel Core i9-13900H',
      ram: '32GB DDR5',
      storage: '1TB Gen4 SSD',
      os: 'Windows 11 Pro',
      macAddress: '00:1A:2B:3C:4D:5E',
      ipAddress: '192.168.10.88',
      hostname: 'knpl-stock-lap02',
      poNumber: 'PO-2024-112',
      invoiceNumber: 'INV-DEL-4411',
      vendor: 'Dell India Enterprise Sales',
      purchasePrice: 225000.00,
      currentValue: 225000.00,
      currency: 'INR',
      purchaseDate: now,
      deliveryDate: now,
      warrantyStart: now,
      warrantyEnd: nextYear,
      accessories: ['130W Type-C Adapter', 'Dell Wireless Mouse'],
      branch: 'Corporate Tower A',
      department: 'IT Operations',
      locationId: loc1.id,
      createdBy: admin.id,
    },
    {
      assetCode: 'KNPL-003',
      tagNumber: 'KNPL-MONITOR-003',
      name: 'LG UltraFine 27" 4K Ergo',
      company: 'KNPL',
      categoryId: categoryMap['Monitor'],
      subcategory: 'Ergonomic Display',
      brand: 'LG',
      model: '27UN880-B',
      serialNumber: '208NTGY8271',
      status: 'UNDER_REPAIR',
      condition: 'DAMAGED',
      poNumber: 'PO-2023-411',
      vendor: 'LG Electronics India',
      purchasePrice: 38500.00,
      currentValue: 28000.00,
      currency: 'INR',
      purchaseDate: oneYearAgo,
      warrantyStart: oneYearAgo,
      warrantyEnd: nextMonth, // Expiring soon!
      remarks: 'Display flickering intermittently when connected via USB-C',
      branch: 'Corporate Tower A',
      department: 'Product Design',
      locationId: loc1.id,
      createdBy: it.id,
    },
    {
      assetCode: 'KNPL-004',
      tagNumber: 'KNPL-SERVER-004',
      name: 'HPE ProLiant DL380 Gen10',
      company: 'KNPL',
      categoryId: categoryMap['Server'],
      subcategory: 'Production Virtualization Server',
      brand: 'HPE',
      model: 'ProLiant DL380 Gen10 2U',
      serialNumber: 'CZ104928A',
      status: 'AVAILABLE',
      condition: 'EXCELLENT',
      processor: '2x Intel Xeon Gold 6248R 24-Core',
      ram: '256GB DDR4 ECC',
      storage: '8x 1.92TB SAS SSD RAID 10',
      os: 'VMware ESXi 8.0',
      macAddress: '94:40:C9:10:4F:AA',
      ipAddress: '10.0.1.15',
      hostname: 'knpl-esxi-prod01',
      poNumber: 'PO-2023-018',
      vendor: 'Hewlett Packard Enterprise',
      purchasePrice: 1250000.00,
      currentValue: 950000.00,
      currency: 'INR',
      purchaseDate: oneYearAgo,
      warrantyStart: oneYearAgo,
      warrantyEnd: nextYear,
      amcStart: oneYearAgo,
      amcEnd: nextYear,
      branch: 'Corporate Tower A',
      department: 'Infrastructure',
      locationId: loc1.id,
      createdBy: admin.id,
    },
    {
      assetCode: 'KNPL-005',
      tagNumber: 'KNPL-SWITCH-005',
      name: 'Cisco Catalyst 9300 48-Port PoE+',
      company: 'KNPL-HYD',
      categoryId: categoryMap['Network Switch'],
      subcategory: 'Core Network Switch',
      brand: 'Cisco',
      model: 'C9300-48P',
      serialNumber: 'FCW2345L09',
      status: 'ASSIGNED',
      condition: 'EXCELLENT',
      purchasePrice: 420000.00,
      currentValue: 350000.00,
      currency: 'INR',
      purchaseDate: sixMonthsAgo,
      warrantyStart: sixMonthsAgo,
      warrantyEnd: nextYear,
      branch: 'Cyber Gateway',
      department: 'IT Infrastructure',
      locationId: loc3.id,
      createdBy: admin.id,
    },
    {
      assetCode: 'KNPL-006',
      tagNumber: 'KNPL-PRINTER-006',
      name: 'HP LaserJet Enterprise MFP M528dn',
      company: 'KNPL',
      categoryId: categoryMap['Printer'],
      subcategory: 'Multi-Function Network Printer',
      brand: 'HP',
      model: 'M528dn',
      serialNumber: 'CNB1N38219',
      status: 'AVAILABLE',
      condition: 'GOOD',
      purchasePrice: 95000.00,
      currentValue: 70000.00,
      currency: 'INR',
      purchaseDate: oneYearAgo,
      warrantyStart: oneYearAgo,
      warrantyEnd: sixMonthsAgo, // Expired warranty
      branch: 'Corporate Tower A',
      department: 'Administration',
      locationId: loc1.id,
      createdBy: admin.id,
    },
    {
      assetCode: 'KNPL-007',
      tagNumber: 'KNPL-LAPTOP-007',
      name: 'Lenovo ThinkPad X1 Carbon Gen 11',
      company: 'KNPL-BLR',
      categoryId: categoryMap['Laptop'],
      subcategory: 'Executive Ultrabook',
      brand: 'Lenovo',
      model: 'X1 Carbon Gen 11',
      serialNumber: 'PF4Z8992',
      status: 'ASSIGNED',
      condition: 'EXCELLENT',
      assignedTo: emp2.name,
      processor: 'Intel Core i7-1365U',
      ram: '32GB LPDDR5',
      storage: '1TB Gen4 SSD',
      os: 'Windows 11 Pro',
      purchasePrice: 188000.00,
      currentValue: 165000.00,
      currency: 'INR',
      purchaseDate: sixMonthsAgo,
      warrantyStart: sixMonthsAgo,
      warrantyEnd: nextYear,
      branch: 'Tech Park Block B',
      department: 'Marketing',
      locationId: loc2.id,
      createdBy: it.id,
    },
    {
      assetCode: 'KNPL-008',
      tagNumber: 'KNPL-DESKTOP-008',
      name: 'Apple Mac Studio M2 Ultra',
      company: 'KNPL-HYD',
      categoryId: categoryMap['Desktop'],
      subcategory: 'Creative Workstation',
      brand: 'Apple',
      model: 'Mac Studio M2 Ultra (2023)',
      serialNumber: 'H782910M9A',
      status: 'ASSIGNED',
      condition: 'EXCELLENT',
      assignedTo: emp3.name,
      processor: 'Apple M2 Ultra 24-Core',
      ram: '128GB Unified',
      storage: '2TB SSD',
      os: 'macOS Sonoma',
      purchasePrice: 419900.00,
      currentValue: 380000.00,
      currency: 'INR',
      purchaseDate: sixMonthsAgo,
      warrantyStart: sixMonthsAgo,
      warrantyEnd: nextYear,
      branch: 'Cyber Gateway',
      department: 'Product Design',
      locationId: loc3.id,
      createdBy: it.id,
    },
    {
      assetCode: 'KNPL-009',
      tagNumber: 'KNPL-LAPTOP-009',
      name: 'Old Dell Latitude 3490 (Scrapped)',
      company: 'KNPL',
      categoryId: categoryMap['Laptop'],
      subcategory: 'Legacy Notebook',
      brand: 'Dell',
      model: 'Latitude 3490',
      serialNumber: '7BXZ891',
      status: 'DISPOSED',
      condition: 'DAMAGED',
      purchasePrice: 48000.00,
      currentValue: 0.00,
      currency: 'INR',
      purchaseDate: new Date(now.getTime() - 1400 * 24 * 3600 * 1000),
      remarks: 'Motherboard burnout; written off by IT committee',
      branch: 'Corporate Tower A',
      locationId: loc1.id,
      createdBy: admin.id,
    },
  ];

  const createdAssets = [];
  for (const a of sampleAssets) {
    const existing = await prisma.asset.findUnique({ where: { assetCode: a.assetCode } });
    if (existing) {
      const updated = await prisma.asset.update({ where: { id: existing.id }, data: a });
      createdAssets.push(updated);
    } else {
      const created = await prisma.asset.create({ data: a });
      createdAssets.push(created);
    }
  }

  // 6. Asset Assignments for active assets
  await prisma.assetAssignment.create({
    data: {
      assetId: createdAssets[0].id,
      assigneeId: emp1.id,
      assigneeName: emp1.name,
      department: emp1.department,
      designation: emp1.designation,
      assignedById: it.id,
      assignedDate: sixMonthsAgo,
      isCurrent: true,
    },
  });

  await prisma.assetAssignment.create({
    data: {
      assetId: createdAssets[6].id,
      assigneeId: emp2.id,
      assigneeName: emp2.name,
      department: emp2.department,
      designation: emp2.designation,
      assignedById: it.id,
      assignedDate: sixMonthsAgo,
      isCurrent: true,
    },
  });

  await prisma.assetAssignment.create({
    data: {
      assetId: createdAssets[7].id,
      assigneeId: emp3.id,
      assigneeName: emp3.name,
      department: emp3.department,
      designation: emp3.designation,
      assignedById: it.id,
      assignedDate: sixMonthsAgo,
      isCurrent: true,
    },
  });

  // 7. Asset Requests in 20-Status Workflow
  // Request 1: Pending employee acceptance
  const req1 = await prisma.assetRequest.create({
    data: {
      requestType: 'new_asset_assignment',
      status: 'employee_pending',
      company: 'KNPL',
      categoryId: categoryMap['Laptop'],
      categoryName: 'Laptop',
      requesterId: hr.id,
      assignedEmployeeId: emp1.id,
      assetId: createdAssets[1].id,
      requesterComment: 'Engineering developer refresh for Rahul Sharma',
      hrApproverId: hr.id,
      hrStatus: 'approved',
      hrComment: 'Employee allocation quota verified and approved',
      hrDate: sixMonthsAgo,
      itApproverId: it.id,
      itStatus: 'approved',
      itComment: 'Dell XPS 15 reserved from available stock',
      itDate: sixMonthsAgo,
      managerId: manager.id,
      managerStatus: 'approved',
      managerComment: 'Approved as per FY budget',
      managerDate: sixMonthsAgo,
      finalManagerId: manager.id,
      finalManagerStatus: 'approved',
      finalManagerComment: 'Final sign-off confirmed before handover',
      finalManagerDate: now,
    },
  });

  await prisma.requestHistory.createMany({
    data: [
      { requestId: req1.id, userId: hr.id, eventType: 'SUBMIT', description: 'Request created by HR', toStatus: 'pending_hr' },
      { requestId: req1.id, userId: hr.id, eventType: 'HR_VERIFY', description: 'HR Verified justification', fromStatus: 'pending_hr', toStatus: 'it_checking' },
      { requestId: req1.id, userId: it.id, eventType: 'IT_RESERVE', description: 'IT reserved Dell XPS 15', fromStatus: 'it_checking', toStatus: 'reserve_manager_pending' },
      { requestId: req1.id, userId: manager.id, eventType: 'MANAGER_APPROVE', description: 'Manager approved reservation', fromStatus: 'reserve_manager_pending', toStatus: 'pending_assignment' },
      { requestId: req1.id, userId: it.id, eventType: 'IT_ASSIGN', description: 'IT configured and ready for handover', fromStatus: 'pending_assignment', toStatus: 'final_manager_pending' },
      { requestId: req1.id, userId: manager.id, eventType: 'FINAL_APPROVE', description: 'Final Manager approved; sent for employee sign-off', fromStatus: 'final_manager_pending', toStatus: 'employee_pending' },
    ],
  });

  // Request 2: IT checking stock
  await prisma.assetRequest.create({
    data: {
      requestType: 'new_asset_assignment',
      status: 'it_checking',
      company: 'KNPL-HYD',
      categoryId: categoryMap['Monitor'],
      categoryName: 'Monitor',
      requesterId: hr.id,
      assignedEmployeeId: emp3.id,
      requesterComment: 'Secondary 4K monitor needed for UI designer',
      hrApproverId: hr.id,
      hrStatus: 'approved',
      hrComment: 'HR verification completed',
      hrDate: now,
    },
  });

  // Request 3: Converted to Procurement (Auto-converted demonstration)
  const req3 = await prisma.assetRequest.create({
    data: {
      requestType: 'new_asset_procurement',
      status: 'accounts_pending',
      company: 'KNPL',
      categoryId: categoryMap['Server'],
      categoryName: 'Server',
      quantity: 1,
      estimatedCost: 1500000.00,
      requesterId: it.id,
      requesterComment: 'AI/ML Compute Node required for Data Science team. No local inventory exists.',
      managerId: manager.id,
      managerStatus: 'approved',
      managerComment: 'Capital expenditure approved under Q3 IT roadmap.',
      managerDate: now,
      procurementSpecs: {
        gpu: '4x NVIDIA RTX 4090',
        cpu: 'AMD EPYC 9354 32-Core',
        ram: '512GB DDR5 ECC',
        storage: '4TB NVMe SSD',
      },
    },
  });

  // 8. Repair Workflow Tickets
  await prisma.repairRequest.upsert({
    where: { ticketNumber: 'REP-2024-001' },
    update: {},
    create: {
      ticketNumber: 'REP-2024-001',
      assetId: createdAssets[2].id, // LG Monitor
      company: 'KNPL',
      issueDescription: 'Screen backlight flickering and USB-C power delivery failure',
      estimatedCost: 8500.00,
      priority: 'HIGH',
      vendor: 'LG Authorized Service Center',
      status: 'pending_manager',
      requestedById: it.id,
    },
  });

  await prisma.repairRequest.upsert({
    where: { ticketNumber: 'REP-2024-002' },
    update: {},
    create: {
      ticketNumber: 'REP-2024-002',
      assetId: createdAssets[0].id,
      company: 'KNPL',
      issueDescription: 'Battery service warning (Cycle count 980) - requires OEM replacement',
      estimatedCost: 19500.00,
      actualCost: 19500.00,
      priority: 'MEDIUM',
      vendor: 'Apple Care Enterprise',
      status: 'in_progress',
      requestedById: emp1.id,
      managerApproverId: manager.id,
      managerComment: 'Approved for urgent employee productivity',
      managerDate: sixMonthsAgo,
      accountsApproverId: accounts.id,
      accountsComment: 'PO issued against maintenance agreement',
      accountsDate: sixMonthsAgo,
      itTechnicianId: it.id,
      itComment: 'Device received at IT desk; dispatched to Apple Service',
      itDate: now,
    },
  });

  // 9. Return Request Workflow
  const return1 = await prisma.returnRequest.upsert({
    where: { returnNumber: 'RET-2024-001' },
    update: {},
    create: {
      returnNumber: 'RET-2024-001',
      employeeId: emp2.id,
      company: 'KNPL-BLR',
      reason: 'Department transfer & asset consolidation',
      status: 'pending_it',
      requestedById: hr.id,
    },
  });

  const existingRetItem = await prisma.returnItem.findFirst({
    where: { returnRequestId: return1.id, assetId: createdAssets[6].id },
  });
  if (!existingRetItem) {
    await prisma.returnItem.create({
      data: {
        returnRequestId: return1.id,
        assetId: createdAssets[6].id,
        isReturned: false,
        condition: 'GOOD',
        remarks: 'Pending physical return at IT counter',
      },
    });
  }

  // 10. Inter-Company Transfer
  await prisma.companyTransfer.upsert({
    where: { transferNumber: 'TRF-2024-001' },
    update: {},
    create: {
      transferNumber: 'TRF-2024-001',
      assetId: createdAssets[1].id,
      sourceCompany: 'KNPL',
      destinationCompany: 'KNPL-BLR',
      reason: 'Resource redeployment to support Bangalore expansion',
      status: 'pending_manager',
      requestedById: it.id,
    },
  });

  // 11. Disposal Request
  await prisma.disposalRequest.upsert({
    where: { disposalNumber: 'DSP-2024-001' },
    update: {},
    create: {
      disposalNumber: 'DSP-2024-001',
      assetId: createdAssets[8].id, // Old Dell
      method: 'SCRAP',
      reason: 'End of useful life, hardware non-functional and unrepairable',
      estimatedSalvageValue: 2500.00,
      actualSalvageValue: 2200.00,
      status: 'completed',
      requestedById: it.id,
      managerApproverId: manager.id,
      managerComment: 'Scrap disposal approved',
      managerDate: now,
      itApproverId: it.id,
      itComment: 'Hard drive degaussed and shredded; metal chassis handed to certified e-waste partner',
      itDate: now,
      disposedAt: now,
    },
  });

  // 12. Employee Onboarding
  const existingOnb = await prisma.onboardingRequest.findFirst({
    where: { employeeName: 'Aditya Varma' },
  });
  if (!existingOnb) {
    await prisma.onboardingRequest.create({
      data: {
        employeeName: 'Aditya Varma',
        email: 'aditya.varma@example.com',
        phone: '+91 98450 11223',
        department: 'Software Engineering',
        designation: 'Senior Backend Engineer',
        location: 'KNPL Head Office',
        joiningDate: nextMonth,
        company: 'KNPL',
        managerName: 'Ananya Roy',
        hrNotes: 'Requires high-spec development laptop, dual monitors, and Bitrix24 + VPN accounts.',
        createSystemAccount: true,
        systemAccountCreated: false,
        createEmailAccount: true,
        emailAccountCreated: false,
        assetRequirement: 'MacBook Pro 16" or Dell Precision, 4K Monitor, Mechanical Keyboard',
        assetsAssigned: false,
        softwareRequirement: 'Docker Desktop, JetBrains All Products, Slack, GitHub Enterprise',
        softwareProvisioned: false,
        status: 'pending',
        requestedById: hr.id,
      },
    });
  }

  // 13. Employee Exit / Leaver Checklist
  const existingExit = await prisma.exitRequest.findFirst({
    where: { email: emp3.email },
  });
  if (!existingExit) {
    const exit1 = await prisma.exitRequest.create({
      data: {
        employeeId: emp3.id,
        employeeName: emp3.name,
        email: emp3.email,
        department: emp3.department,
        designation: emp3.designation,
        company: 'KNPL-HYD',
        lastWorkingDay: nextMonth,
        reason: 'Relocating overseas',
        hrNotes: 'Notice period initiated. Coordinate recovery of high-end Mac Studio workstation.',
        deactivateSystem: false,
        deactivateEmail: false,
        collectAssets: false,
        deactivateSynology: false,
        deactivatePassworks: false,
        status: 'in_progress',
        initiatedById: hr.id,
      },
    });

    await prisma.exitAssetCollection.create({
      data: {
        exitRequestId: exit1.id,
        assetId: createdAssets[7].id, // Apple Mac Studio
        isCollected: false,
        condition: 'EXCELLENT',
        remarks: 'Physical recovery scheduled on last working day',
      },
    });
  }

  console.log('✅ Enterprise Seed completed successfully!');
  console.log('Login credentials:');
  console.log('  Admin (Asset Manager):   admin@example.com    / Admin@123');
  console.log('  Manager (Operations):    manager@example.com  / Manager@123');
  console.log('  HR Lead:                 hr@example.com       / Hr@12345');
  console.log('  IT Administrator:        it@example.com       / It@12345');
  console.log('  Accounts / Finance:      accounts@example.com / Accounts@123');
  console.log('  Employee (Viewer):       viewer@example.com   / Viewer@123');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });