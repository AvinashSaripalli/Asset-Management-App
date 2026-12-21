import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const now = Date.now();
const day = 86400000;
const at = (days, hour = 10) => {
  const d = new Date(now + days * day);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const ORG_SLUG = 'kn-advisors';

async function main() {
  const org = await prisma.organization.findUnique({ where: { slug: ORG_SLUG } });
  if (!org) throw new Error(`Organization ${ORG_SLUG} not found. Run the base seed first.`);
  const organizationId = org.id;

  const admin = await prisma.user.findFirst({ where: { organizationId, email: 'avinashs@knadvisors.pro' } });
  if (!admin) throw new Error('Admin user not found.');
  const operator = async (email) => prisma.user.findFirst({ where: { organizationId, email } });

  const it = (await operator('itsupport@knadvisors.pro')) || admin;
  const manager = (await operator('sathishm@knadvisors.pro')) || admin;
  const finance = (await operator('princeavinash2000@gmail.com')) || admin;
  const hr = (await operator('avinashsaripalli2000@gmail.com')) || admin;

  const ensureUser = async ({ name, email, employeeId, department, designation, role = 'EMPLOYEE' }) => {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return existing;
    return prisma.user.create({
      data: { organizationId, name, email, employeeId, department, designation, role, isOperator: false },
    });
  };

  const people = {};
  for (const person of [
    { key: 'rahul', name: 'Rahul Sharma', email: 'rahul.sharma@knadvisors.in', employeeId: 'EMP-101', department: 'Engineering', designation: 'Senior Developer' },
    { key: 'priya', name: 'Priya Patel', email: 'priya.patel@knadvisors.in', employeeId: 'EMP-102', department: 'Tax & Audit', designation: 'Audit Manager' },
    { key: 'vikram', name: 'Vikram Singh', email: 'vikram.singh@knadvisors.in', employeeId: 'EMP-103', department: 'Compliance', designation: 'Company Secretary' },
    { key: 'sneha', name: 'Sneha Rao', email: 'sneha.rao@knadvisors.in', employeeId: 'EMP-104', department: 'Design', designation: 'Product Designer' },
    { key: 'arjun', name: 'Arjun Nair', email: 'arjun.nair@knadvisors.in', employeeId: 'EMP-105', department: 'IT', designation: 'Systems Engineer' },
    { key: 'meera', name: 'Meera Iyer', email: 'meera.iyer@knadvisors.in', employeeId: 'EMP-106', department: 'People', designation: 'People Partner' },
    { key: 'rohit', name: 'Rohit Das', email: 'rohit.das@knadvisors.in', employeeId: 'EMP-107', department: 'Sales', designation: 'Account Executive' },
    { key: 'kavya', name: 'Kavya Menon', email: 'kavya.menon@knadvisors.in', employeeId: 'EMP-108', department: 'Engineering', designation: 'QA Lead' },
  ]) {
    people[person.key] = await ensureUser(person);
  }
  const kiran = await prisma.user.findFirst({ where: { organizationId, email: 'kiranm@gmail.com' } });
  if (kiran) people.kiran = kiran;

  for (const dept of [
    ['ENG', 'Engineering', 'Rahul Sharma'],
    ['FIN', 'Finance', 'Deepak Mehta'],
    ['PEO', 'People Operations', 'Pooja Verma'],
    ['ITO', 'IT Operations', 'Kiran Reddy'],
    ['OPS', 'Operations', 'Ananya Roy'],
    ['SAL', 'Sales', 'Rohit Das'],
  ]) {
    await prisma.department.upsert({
      where: { organizationId_code: { organizationId, code: dept[0] } },
      update: {},
      create: { organizationId, code: dept[0], name: dept[1], headName: dept[2] },
    });
  }

  const locationDefs = [
    ['HQ-HYD', 'Head Office - Hyderabad', 'KN Advisors Tower', '2nd Floor', 'Hyderabad'],
    ['IT-STORE', 'IT Store Room', 'KN Advisors Tower', '1st Floor', 'Hyderabad'],
    ['SRV-RM-B', 'Server Room B', 'KN Advisors Tower', 'Basement', 'Hyderabad'],
    ['MUM-OFF', 'Mumbai Office', 'Bandra Business Park', '7th Floor', 'Mumbai'],
    ['HO-DEL', 'Delhi Office', 'Nehru Place', '4th Floor', 'New Delhi'],
  ];
  const locations = {};
  for (const [code, name, building, floor, city] of locationDefs) {
    locations[code] = await prisma.location.upsert({
      where: { organizationId_code: { organizationId, code } },
      update: {},
      create: { organizationId, code, name, building, floor, city },
    });
  }

  const categoryDefs = [
    ['LAPTOP', 'Laptop', 4, 5],
    ['DESKTOP', 'Desktop', 5, 5],
    ['MAC', 'Mac', 4, 5],
    ['MONITOR', 'Monitor', 5, 5],
    ['MOUSE', 'Mouse', 3, 0],
    ['KEYBRD', 'Keyboard', 3, 0],
    ['PHONE', 'Phone', 3, 5],
    ['TABLET', 'Tablet', 3, 5],
    ['TV', 'TV', 6, 5],
    ['HEADSET', 'Headset', 3, 0],
    ['PRINTER', 'Printer', 5, 5],
    ['DOCK', 'Docking Station', 4, 5],
    ['WEBCAM', 'Webcam', 3, 0],
    ['ROUTER', 'Router', 5, 5],
    ['SERVER', 'Server', 6, 5],
    ['SWITCH', 'Network Switch', 6, 5],
  ];
  const categories = {};
  for (const [code, name, usefulLifeYears, salvagePercent] of categoryDefs) {
    categories[code] = await prisma.category.upsert({
      where: { organizationId_code: { organizationId, code } },
      update: {},
      create: { organizationId, code, name, usefulLifeYears, salvagePercent },
    });
  }

  const stockroomDefs = [
    ['KNPL', 'KNPL', 'HQ-HYD'],
    ['IT-STORE', 'IT Store', 'IT-STORE'],
    ['SRV-STORE', 'Server Room Store', 'SRV-RM-B'],
  ];
  const stockrooms = {};
  for (const [code, name, locCode] of stockroomDefs) {
    stockrooms[code] = await prisma.stockroom.upsert({
      where: { organizationId_code: { organizationId, code } },
      update: {},
      create: { organizationId, code, name, locationId: locations[locCode]?.id },
    });
  }

  const stockDefs = [
    ['IT-STORE', 'Dell Latitude 7440', 'LAP-DL-7440', 6, 2, 'LAPTOP'],
    ['IT-STORE', 'ThinkPad T14 Gen 4', 'LAP-TP-T14', 4, 2, 'LAPTOP'],
    ['IT-STORE', 'MacBook Air 15 M3', 'LAP-MBA-15', 2, 1, 'MAC'],
    ['IT-STORE', 'Dell UltraSharp U2724D', 'MON-DU-2724', 9, 3, 'MONITOR'],
    ['IT-STORE', 'Logitech MX Master 3S', 'MOU-LG-MX3', 18, 6, 'MOUSE'],
    ['IT-STORE', 'Keychron K8 Keyboard', 'KEY-KC-K8', 11, 4, 'KEYBRD'],
    ['IT-STORE', 'Jabra Evolve2 65', 'HDS-JB-EV2', 7, 3, 'HEADSET'],
    ['IT-STORE', 'Dell WD19S Dock', 'DCK-DL-WD19', 8, 2, 'DOCK'],
    ['IT-STORE', 'Logitech C920 Webcam', 'WEB-LG-C920', 5, 2, 'WEBCAM'],
    ['SRV-STORE', 'Cisco Catalyst 9200', 'SW-CS-9200', 3, 1, 'SWITCH'],
    ['SRV-STORE', 'Dell PowerEdge R750', 'SRV-DL-R750', 1, 1, 'SERVER'],
    ['SRV-STORE', 'Fortinet FortiGate 60F', 'FW-FT-60F', 2, 1, 'ROUTER'],
  ];
  for (const [room, name, sku, qty, reorder, cat] of stockDefs) {
    const item = await prisma.stockItem.upsert({
      where: { organizationId_stockroomId_name: { organizationId, stockroomId: stockrooms[room].id, name } },
      update: {},
      create: {
        organizationId,
        stockroomId: stockrooms[room].id,
        categoryId: categories[cat].id,
        name,
        sku,
        quantityOnHand: qty,
        reorderPoint: reorder,
      },
    });
    const movement = await prisma.stockMovement.findFirst({ where: { organizationId, stockItemId: item.id } });
    if (!movement) {
      await prisma.stockMovement.create({
        data: { organizationId, stockItemId: item.id, movementType: 'IN', quantity: qty + reorder, notes: 'Opening balance', createdById: admin.id },
      });
    }
  }

  const vendorDefs = [
    ['Dell Technologies', 'Dell India', 'VEND-DELL', 'GOLD', 'ops@dell.example', '+91 80 4000 1000'],
    ['HP Business', 'HP Enterprise', 'VEND-HP', 'SILVER', 'account@hp.example', '+91 80 4000 2000'],
    ['Cisco Partner', 'NetEdge Systems', 'VEND-CISCO', 'GOLD', 'support@netedge.example', '+91 80 4000 3000'],
    ['Lenovo Enterprise', 'Lenovo India', 'VEND-LENOVO', 'STANDARD', 'sales@lenovo.example', '+91 80 4000 4000'],
    ['Adobe Systems', 'Adobe', 'VEND-ADOBE', 'STANDARD', 'enterprise@adobe.example', '+1 408 536 6000'],
    ['Microsoft Corporation', 'Microsoft', 'VEND-MSFT', 'GOLD', 'licensing@microsoft.example', '+1 425 882 8080'],
    ['Figma Inc.', 'Figma', 'VEND-FIGMA', 'STANDARD', 'billing@figma.example', '+1 415 890 9000'],
  ];
  const vendors = {};
  for (const [name, contactName, code, slaTier, contactEmail, contactPhone] of vendorDefs) {
    vendors[name] = await prisma.vendor.upsert({
      where: { organizationId_name: { organizationId, name } },
      update: {},
      create: { organizationId, name, code, contactName, contactEmail, contactPhone, slaTier },
    });
  }

  const contractDefs = [
    ['VC-2026-001', 'Dell enterprise support - laptops & servers', 'Dell Technologies', 'SUPPORT', -200, 165, 480000, 'ACTIVE'],
    ['VC-2026-002', 'HP printer fleet AMC', 'HP Business', 'AMC', -320, 45, 180000, 'EXPIRING'],
    ['VC-2026-003', 'Cisco network hardware support', 'Cisco Partner', 'SUPPORT', -90, 275, 320000, 'ACTIVE'],
    ['VC-2026-004', 'Adobe creative cloud agreement', 'Adobe Systems', 'SAAS_AGREEMENT', -365, 20, 240000, 'EXPIRING'],
    ['VC-2026-005', 'Microsoft 365 enterprise agreement', 'Microsoft Corporation', 'SAAS_AGREEMENT', -500, 230, 540000, 'ACTIVE'],
    ['VC-2026-006', 'Lenovo laptop lease - sales team', 'Lenovo Enterprise', 'LEASE', -400, -12, 150000, 'EXPIRED'],
  ];
  const contracts = {};
  for (const [contractNumber, title, vendorName, contractType, startDays, endDays, annualCost, status] of contractDefs) {
    contracts[contractNumber] = await prisma.vendorContract.upsert({
      where: { organizationId_contractNumber: { organizationId, contractNumber } },
      update: {},
      create: {
        organizationId,
        vendorId: vendors[vendorName].id,
        contractNumber,
        title,
        contractType,
        startDate: at(startDays),
        endDate: at(endDays),
        annualCost,
        status,
        noticeDays: 30,
        autoRenew: status === 'ACTIVE',
      },
    });
  }

  const licenseDefs = [
    ['Microsoft 365 E3', 'Microsoft', 'PER_USER', 60, 3600, 25, 'VC-2026-005'],
    ['Adobe Creative Cloud', 'Adobe', 'PER_USER', 10, 2400, 20, 'VC-2026-004'],
    ['Slack Business+', 'Salesforce', 'PER_USER', 40, 900, 42, null],
    ['Atlassian Jira Software', 'Atlassian', 'PER_USER', 30, 750, 60, null],
    ['GitHub Enterprise', 'GitHub', 'PER_USER', 20, 2100, 90, null],
    ['Figma Organization', 'Figma', 'PER_USER', 8, 1800, 15, null],
    ['Zoom Workplace', 'Zoom', 'PER_USER', 35, 500, 75, null],
    ['Windows Server Datacenter', 'Microsoft', 'PER_DEVICE', 4, 24000, 180, 'VC-2026-001'],
  ];
  const licenses = [];
  for (const [name, publisher, licenseType, totalSeats, costPerSeat, renewDays, contractNumber] of licenseDefs) {
    let license = await prisma.softwareLicense.findFirst({ where: { organizationId, name } });
    if (!license) {
      const vendor = Object.values(vendors).find((v) => v.name.toLowerCase().includes(publisher.toLowerCase())) || null;
      license = await prisma.softwareLicense.create({
        data: {
          organizationId,
          name,
          publisher,
          licenseType,
          totalSeats,
          costPerSeat,
          renewalDate: at(renewDays),
          vendorId: vendor?.id,
          contractId: contractNumber ? contracts[contractNumber].id : undefined,
        },
      });
    }
    licenses.push(license);
  }
  for (const [index, user] of Object.values(people).entries()) {
    for (const license of licenses.slice(0, (index % 4) + 2)) {
      const exists = await prisma.licenseAssignment.findFirst({ where: { organizationId, licenseId: license.id, userId: user.id } });
      if (!exists) await prisma.licenseAssignment.create({ data: { organizationId, licenseId: license.id, userId: user.id } });
    }
  }

  const assetDefs = [
    ['KA-1001', 'Dell Latitude 7440', 'Dell', 'Latitude 7440', 'LAPTOP', 'IT-STORE', 'ASSIGNED', 'GOOD', 125000, 120, 'rahul'],
    ['KA-1002', 'Dell Latitude 7440', 'Dell', 'Latitude 7440', 'LAPTOP', 'IT-STORE', 'ASSIGNED', 'GOOD', 125000, 120, 'priya'],
    ['KA-1003', 'MacBook Pro 14 M3', 'Apple', 'A2918', 'MAC', 'HQ-HYD', 'ASSIGNED', 'NEW', 219900, 300, 'sneha'],
    ['KA-1004', 'MacBook Air 15 M3', 'Apple', 'A3114', 'MAC', 'HQ-HYD', 'ASSIGNED', 'GOOD', 144900, 200, 'kavya'],
    ['KA-1005', 'Dell PowerEdge R750', 'Dell', 'R750', 'SERVER', 'SRV-RM-B', 'UNDER_REPAIR', 'FAIR', 890000, 60, null],
    ['KA-1006', 'Cisco Catalyst 9200', 'Cisco', 'C9200L-24P', 'SWITCH', 'SRV-RM-B', 'UNDER_REPAIR', 'FAIR', 215000, 20, null],
    ['KA-1007', 'HP LaserJet Pro M404', 'HP', 'M404dn', 'PRINTER', 'HQ-HYD', 'UNDER_REPAIR', 'DAMAGED', 42000, -10, null],
    ['KA-1008', 'Dell UltraSharp U2724D', 'Dell', 'U2724D', 'MONITOR', 'IT-STORE', 'AVAILABLE', 'NEW', 38000, 180, null],
    ['KA-1009', 'Dell UltraSharp U2724D', 'Dell', 'U2724D', 'MONITOR', 'IT-STORE', 'AVAILABLE', 'NEW', 38000, 180, null],
    ['KA-1010', 'Logitech MX Master 3S', 'Logitech', 'MX Master 3S', 'MOUSE', 'IT-STORE', 'AVAILABLE', 'NEW', 9500, 180, null],
    ['KA-1011', 'Keychron K8 Keyboard', 'Keychron', 'K8 Pro', 'KEYBRD', 'IT-STORE', 'AVAILABLE', 'GOOD', 8500, 180, null],
    ['KA-1012', 'Jabra Evolve2 65', 'Jabra', 'Evolve2 65', 'HEADSET', 'IT-STORE', 'ASSIGNED', 'GOOD', 22000, 90, 'arjun'],
    ['KA-1013', 'Dell WD19S Dock', 'Dell', 'WD19S', 'DOCK', 'IT-STORE', 'ASSIGNED', 'GOOD', 18000, 90, 'meera'],
    ['KA-1014', 'Logitech C920 Webcam', 'Logitech', 'C920', 'WEBCAM', 'IT-STORE', 'AVAILABLE', 'GOOD', 7000, 180, null],
    ['KA-1015', 'iPhone 15 Pro', 'Apple', 'A3101', 'PHONE', 'HQ-HYD', 'ASSIGNED', 'NEW', 129900, 240, 'rohit'],
    ['KA-1016', 'Samsung Galaxy Tab S9', 'Samsung', 'SM-X710', 'TABLET', 'IT-STORE', 'RESERVED', 'NEW', 68000, 240, null],
    ['KA-1017', 'Sony Bravia 55 4K', 'Sony', 'XR-55A80L', 'TV', 'HQ-HYD', 'AVAILABLE', 'GOOD', 98000, 150, null],
    ['KA-1018', 'Fortinet FortiGate 60F', 'Fortinet', 'FG-60F', 'ROUTER', 'SRV-RM-B', 'AVAILABLE', 'GOOD', 54000, 100, null],
    ['KA-1019', 'Dell Latitude 7430', 'Dell', 'Latitude 7430', 'LAPTOP', 'IT-STORE', 'LOST', 'GOOD', 110000, 30, null],
    ['KA-1020', 'Dell OptiPlex 7010', 'Dell', '7010', 'DESKTOP', 'HQ-HYD', 'ASSIGNED', 'GOOD', 62000, 90, 'vikram'],
    ['KA-1021', 'HP EliteBook 840 G10', 'HP', '840 G10', 'LAPTOP', 'MUM-OFF', 'ASSIGNED', 'GOOD', 118000, 140, 'kavya'],
    ['KA-1022', 'Dell Latitude 7420', 'Dell', '7420', 'LAPTOP', 'IT-STORE', 'DISPOSED', 'DAMAGED', 95000, -200, null],
    ['KA-1023', 'ThinkPad T14 Gen 4', 'Lenovo', 'T14 Gen 4', 'LAPTOP', 'IT-STORE', 'AVAILABLE', 'NEW', 105000, 240, null],
    ['KA-1024', 'MacBook Air 13 M2', 'Apple', 'A2681', 'MAC', 'IT-STORE', 'AVAILABLE', 'GOOD', 99900, 90, null],
  ];

  const assets = {};
  for (const [assetCode, name, brand, model, cat, locCode, status, condition, price, warrantyDays, assigneeKey] of assetDefs) {
    const assignedToId = assigneeKey ? people[assigneeKey]?.id : null;
    const data = {
      organizationId,
      assetCode,
      tagNumber: assetCode,
      serialNumber: `SN-${assetCode}`,
      name,
      brand,
      model,
      categoryId: categories[cat].id,
      locationId: locations[locCode]?.id,
      assignedToId,
      status,
      condition,
      purchaseDate: at(-Math.max(30, Math.abs(warrantyDays)) - 60),
      purchasePrice: price,
      currentValue: Math.round(price * 0.78),
      warrantyEnd: at(warrantyDays),
      vendor: brand,
      invoiceNumber: `INV-${assetCode}`,
      disposedAt: status === 'DISPOSED' ? at(-30) : undefined,
      disposalMethod: status === 'DISPOSED' ? 'RECYCLED' : undefined,
      salvageValue: status === 'DISPOSED' ? Math.round(price * 0.05) : undefined,
    };
    assets[assetCode] = await prisma.asset.upsert({
      where: { organizationId_assetCode: { organizationId, assetCode } },
      update: {},
      create: data,
    });

    if (assignedToId && status === 'ASSIGNED') {
      const event = await prisma.custodyEvent.findFirst({ where: { organizationId, assetId: assets[assetCode].id, eventType: 'ISSUED' } });
      if (!event) {
        await prisma.custodyEvent.create({
          data: {
            organizationId,
            assetId: assets[assetCode].id,
            userId: assignedToId,
            performedById: admin.id,
            eventType: 'ISSUED',
            condition,
            receiptNumber: `DEL-${assetCode}`,
            notes: 'Handover recorded during demo seeding',
          },
        });
      }
    }
  }

  const repairDefs = [
    ['KA-1005', 'OPEN', 'HIGH', 'RAID controller battery failure', 14500],
    ['KA-1006', 'IN_PROGRESS', 'CRITICAL', 'PoE port fault diagnosis & firmware inspection', 8500],
    ['KA-1007', 'COMPLETED', 'MEDIUM', 'Fuser assembly replacement', 6200],
  ];
  for (const [code, status, priority, issueDescription, cost] of repairDefs) {
    const asset = assets[code];
    const existing = await prisma.repairTicket.findFirst({ where: { organizationId, assetId: asset.id } });
    if (!existing) {
      await prisma.repairTicket.create({
        data: {
          organizationId,
          assetId: asset.id,
          reportedById: admin.id,
          vendor: 'Authorized Service Center',
          issueDescription,
          priority,
          status,
          estimatedCost: cost,
          actualCost: status === 'COMPLETED' ? cost : 0,
          completedAt: status === 'COMPLETED' ? at(-5) : undefined,
          resolutionNotes: status === 'COMPLETED' ? 'Part replaced and tested.' : undefined,
        },
      });
    }
  }

  const planDefs = [
    ['KA-1005', 'Quarterly server health check', 90, 12, 'HIGH'],
    ['KA-1006', 'Switch firmware & PoE audit', 120, 25, 'MEDIUM'],
    ['KA-1007', 'Printer consumables service', 60, 8, 'MEDIUM'],
    ['KA-1020', 'Workstation quarterly tune-up', 90, 40, 'LOW'],
  ];
  for (const [code, name, frequencyDays, dueIn, priority] of planDefs) {
    const asset = assets[code];
    const existing = await prisma.maintenancePlan.findFirst({ where: { organizationId, assetId: asset.id, name } });
    if (!existing) {
      await prisma.maintenancePlan.create({
        data: {
          organizationId,
          assetId: asset.id,
          name,
          description: 'Preventive maintenance generated from the demo dataset.',
          frequencyDays,
          nextDueAt: at(dueIn),
          priority,
          createdById: admin.id,
          checklistTemplate: ['Inspect hardware', 'Clean and update firmware', 'Verify backups', 'Record findings'],
        },
      });
    }
  }

  const workOrderDefs = [
    ['KA-1001', 'Laptop battery swelling - Latitude 7440', 'CORRECTIVE', 'HIGH', 'IN_PROGRESS', 'it', 2, 0.3],
    ['KA-1005', 'Quarterly PM - PowerEdge R750', 'PREVENTIVE', 'MEDIUM', 'OPEN', 'it', 8, 0.6],
    ['KA-1006', 'Switch PoE port fault', 'CORRECTIVE', 'CRITICAL', 'ON_HOLD', 'it', -2, 0.5],
    ['KA-1008', 'Monitor flicker diagnosis', 'CORRECTIVE', 'LOW', 'COMPLETED', 'it', -10, 1],
    ['KA-1007', 'Printer maintenance kit', 'PREVENTIVE', 'MEDIUM', 'COMPLETED', 'it', -18, 1.5],
    ['KA-1003', 'MacBook keyboard replacement', 'CORRECTIVE', 'HIGH', 'OPEN', 'it', -3, 1.2],
    ['KA-1018', 'Firewall firmware upgrade', 'PREVENTIVE', 'MEDIUM', 'IN_PROGRESS', 'it', 4, 0.8],
    ['KA-1013', 'Docking station RMA', 'CORRECTIVE', 'LOW', 'OPEN', 'it', 6, 0.2],
    ['KA-1005', 'UPS battery replacement', 'CORRECTIVE', 'CRITICAL', 'OPEN', 'it', 0, 2.4],
    ['KA-1017', 'Projector lamp replacement', 'CORRECTIVE', 'MEDIUM', 'COMPLETED', 'it', -25, 2],
    ['KA-1018', 'Router fan noise', 'CORRECTIVE', 'LOW', 'ON_HOLD', 'it', 12, 0.6],
    ['KA-1020', 'Workstation RAM upgrade', 'CORRECTIVE', 'MEDIUM', 'OPEN', 'it', 5, 0.4],
  ];
  let createdWorkOrders = 0;
  for (const [code, title, type, priority, status, assigneeKey, dueIn, laborHours] of workOrderDefs) {
    const asset = assets[code];
    const existing = await prisma.workOrder.findFirst({ where: { organizationId, assetId: asset.id, title } });
    if (existing) continue;
    const wo = await prisma.workOrder.create({
      data: {
        organizationId,
        assetId: asset.id,
        title,
        description: 'Field service work recorded by the demo dataset.',
        type,
        priority,
        status,
        assignedToId: people[assigneeKey]?.id || it.id,
        createdById: admin.id,
        dueDate: at(dueIn),
        startedAt: ['IN_PROGRESS', 'ON_HOLD', 'COMPLETED'].includes(status) ? at(-2) : undefined,
        completedAt: status === 'COMPLETED' ? at(-1) : undefined,
        resolutionNotes: status === 'COMPLETED' ? 'Resolved on site and verified with the user.' : undefined,
        laborCost: Math.round(laborHours * 900),
        partsCost: status === 'COMPLETED' ? 4200 : 0,
        downtimeMinutes: status === 'COMPLETED' ? 180 : 45,
      },
    });
    await prisma.workOrderTask.createMany({
      data: [
        { workOrderId: wo.id, sequence: 1, title: 'Diagnose the reported issue', isCompleted: status !== 'OPEN', completedAt: status !== 'OPEN' ? at(-2) : undefined },
        { workOrderId: wo.id, sequence: 2, title: 'Apply fix or replace part', isCompleted: status === 'COMPLETED', completedAt: status === 'COMPLETED' ? at(-1) : undefined },
        { workOrderId: wo.id, sequence: 3, title: 'Verify with the custodian', isCompleted: status === 'COMPLETED', completedAt: status === 'COMPLETED' ? at(-1) : undefined },
      ],
    });
    createdWorkOrders += 1;
  }

  const transferAsset = assets['KA-1023'];
  const existingTransfer = await prisma.transferOrder.findFirst({ where: { organizationId, assetId: transferAsset.id } });
  if (!existingTransfer) {
    await prisma.transferOrder.create({
      data: {
        organizationId,
        assetId: transferAsset.id,
        fromLocationId: locations['IT-STORE'].id,
        toLocationId: locations['MUM-OFF'].id,
        fromStockroomId: stockrooms['IT-STORE'].id,
        status: 'IN_TRANSIT',
        requestedById: admin.id,
        notes: 'Rebalance laptop stock to Mumbai office.',
        shippedAt: at(-2),
      },
    });
  }

  const loanAsset = assets['KA-1016'];
  const existingLoan = await prisma.assetLoan.findFirst({ where: { organizationId, assetId: loanAsset.id } });
  if (!existingLoan) {
    await prisma.assetLoan.create({
      data: {
        organizationId,
        assetId: loanAsset.id,
        borrowerId: people.hr?.id || (hr && hr.id) || admin.id,
        issuedById: admin.id,
        status: 'ACTIVE',
        dueDate: at(7),
        issuedAt: at(-7),
        notes: 'Tablet issued for the hiring drive.',
      },
    });
  }

  const floorAuditDefs = [
    ['FA-DEMO-001', 'HQ-HYD', 42, 40, 1, 1, 0, -12],
    ['FA-DEMO-002', 'IT-STORE', 28, 27, 0, 1, 0, -30],
    ['FA-DEMO-003', 'SRV-RM-B', 12, 12, 0, 0, 0, -45],
  ];
  for (const [certificateNo, locCode, totalExpected, verifiedCount, mislocatedCount, missingCount, unregisteredCount, when] of floorAuditDefs) {
    const existing = await prisma.floorAudit.findFirst({ where: { organizationId, certificateNo } });
    if (!existing) {
      await prisma.floorAudit.create({
        data: {
          organizationId,
          locationId: locations[locCode].id,
          auditorId: admin.id,
          certificateNo,
          totalExpected,
          verifiedCount,
          mislocatedCount,
          missingCount,
          unregisteredCount,
          remarks: missingCount ? 'Missing units escalated to IT operations.' : 'All units reconciled.',
          completedAt: at(when),
        },
      });
    }
  }

  const approvalDefs = [
    ['Procurement - 10 × Dell Latitude 7440', 'PROCUREMENT', 'PENDING', 0, 1250000, ['ADMIN', 'FINANCE'], 'New joiners need laptops this quarter.'],
    ['Repair approval - PowerEdge R750 RAID battery', 'REPAIR', 'PENDING', 1, 14500, ['ADMIN'], 'Server battery fault reported by monitoring.'],
    ['Return - MacBook Air 13 M2', 'RETURN', 'PENDING', 2, 0, ['MANAGER', 'ADMIN'], 'Asset returned by a leaving employee.'],
    ['Disposal - Latitude 7420', 'DISPOSAL', 'PENDING', 3, 9000, ['FINANCE', 'ADMIN'], 'End-of-life laptop beyond repair.'],
    ['Procurement - Adobe Creative Cloud renewal', 'PROCUREMENT', 'APPROVED', -6, 240000, ['FINANCE'], 'Annual design software renewal.'],
    ['Repair - HP LaserJet fuser', 'REPAIR', 'REJECTED', -9, 6200, ['FINANCE'], 'Repair quote exceeded replacement value.'],
    ['Procurement - Jabra headsets', 'PROCUREMENT', 'EXECUTED', -14, 110000, ['FINANCE', 'ADMIN'], 'Support team headsets delivered.'],
  ];
  for (const [summary, subjectType, status, daysAgo, amount, roles, payloadNote] of approvalDefs) {
    const existing = await prisma.approvalRequest.findFirst({ where: { organizationId, summary } });
    if (existing) continue;
    const request = await prisma.approvalRequest.create({
      data: {
        organizationId,
        subjectType,
        subjectId: `demo-${subjectType.toLowerCase()}-${Math.abs(daysAgo)}`,
        status,
        currentSequence: status === 'PENDING' ? 1 : roles.length,
        requestedById: people.rahul?.id || admin.id,
        requestedForId: people.sneha?.id || admin.id,
        amount,
        summary,
        payload: { note: payloadNote },
        completedAt: status === 'PENDING' ? undefined : at(daysAgo),
      },
    });
    for (const [index, role] of roles.entries()) {
      const stageStatus =
        status === 'PENDING'
          ? index === 0 ? 'IN_REVIEW' : 'PENDING'
          : status === 'REJECTED' && index === roles.length - 1 ? 'REJECTED' : 'APPROVED';
      const stage = await prisma.approvalStageInstance.create({
        data: {
          organizationId,
          requestId: request.id,
          sequence: index + 1,
          name: index === 0 ? 'Manager review' : index === 1 ? 'Finance validation' : 'Final approval',
          mode: 'ANY',
          approverRoles: [role],
          requiredApprovals: 1,
          status: stageStatus,
          approvalCount: stageStatus === 'APPROVED' ? 1 : 0,
          startedAt: at(daysAgo - index),
          completedAt: stageStatus === 'APPROVED' || stageStatus === 'REJECTED' ? at(daysAgo - index + 1) : undefined,
        },
      });
      if (stageStatus === 'APPROVED' || stageStatus === 'REJECTED') {
        await prisma.approvalDecision.create({
          data: {
            organizationId,
            requestId: request.id,
            stageId: stage.id,
            actorId: admin.id,
            decision: stageStatus === 'REJECTED' ? 'REJECT' : 'APPROVE',
            comment: stageStatus === 'REJECTED' ? 'Cost exceeds the replacement value.' : 'Reviewed and approved.',
          },
        });
      }
    }
  }

  const warrantyAsset = assets['KA-1007'];
  const existingClaim = await prisma.recoveryClaim.findFirst({ where: { organizationId, assetId: warrantyAsset.id } });
  if (!existingClaim) {
    await prisma.recoveryClaim.create({
      data: {
        organizationId,
        assetId: warrantyAsset.id,
        userId: people.vikram?.id || admin.id,
        createdById: admin.id,
        claimType: 'DAMAGED_HARDWARE',
        description: 'Fuser damage assessed during return inspection.',
        estimatedAmount: 6200,
        status: 'PENDING_SETTLEMENT',
        missingItems: { items: ['Fuser assembly'] },
      },
    });
  }

  const seq = await prisma.assetSequence.findUnique({ where: { organizationId } });
  if (!seq) await prisma.assetSequence.create({ data: { organizationId, lastValue: 2000 } });
  else if (seq.lastValue < 2000) await prisma.assetSequence.update({ where: { organizationId }, data: { lastValue: 2000 } });

  console.log(`Demo data ready for ${org.name}: ${Object.keys(assets).length} assets, ${licenses.length} licenses, ${createdWorkOrders} new work orders.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
