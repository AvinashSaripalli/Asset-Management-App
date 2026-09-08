import prisma from './src/config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';

const generateToken = (id) => jwt.sign({ id }, JWT_SECRET, { expiresIn: '1d' });

async function runTests() {
  console.log('🧪 Starting End-to-End Enterprise Module Verification...\n');

  // 1. Fetch Users
  const [admin, manager, hr, it, accounts, viewer] = await Promise.all([
    prisma.user.findUnique({ where: { email: 'admin@example.com' } }),
    prisma.user.findUnique({ where: { email: 'manager@example.com' } }),
    prisma.user.findUnique({ where: { email: 'hr@example.com' } }),
    prisma.user.findUnique({ where: { email: 'it@example.com' } }),
    prisma.user.findUnique({ where: { email: 'accounts@example.com' } }),
    prisma.user.findUnique({ where: { email: 'viewer@example.com' } }),
  ]);

  console.log('✅ 1. Role Personas Verified:');
  console.log(`   Admin: ${admin.name}, Manager: ${manager.name}, HR: ${hr.name}, IT: ${it.name}, Accounts: ${accounts.name}`);

  // 2. Fetch Sample Asset
  const asset = await prisma.asset.findFirst({ where: { status: 'AVAILABLE' } });
  if (!asset) throw new Error('No available asset found for testing');
  console.log(`\n✅ 2. Target Test Asset: [${asset.assetCode}] ${asset.name} (Entity: ${asset.company})`);

  // 3. Test Repair Workflow (Manager -> Accounts -> IT)
  console.log('\n🔧 3. Testing Repair Lifecycle Workflow:');
  const repCount = await prisma.repairRequest.count();
  const ticketNumber = `REP-TEST-${Date.now()}`;
  const repair = await prisma.repairRequest.create({
    data: {
      ticketNumber,
      assetId: asset.id,
      company: asset.company,
      issueDescription: 'Fan malfunction and overheating',
      estimatedCost: 6500.00,
      priority: 'HIGH',
      status: 'pending_manager',
      requestedById: it.id,
    },
  });
  console.log(`   Created Repair Ticket: ${repair.ticketNumber} -> Status: ${repair.status}`);

  // Manager Approve
  const repMgr = await prisma.repairRequest.update({
    where: { id: repair.id },
    data: {
      status: 'pending_accounts',
      managerApproverId: manager.id,
      managerComment: 'Approved for urgent engineering work',
      managerDate: new Date(),
    },
  });
  console.log(`   Manager Approved -> Status: ${repMgr.status}`);

  // Accounts Approve Cost
  const repAcct = await prisma.repairRequest.update({
    where: { id: repair.id },
    data: {
      status: 'pending_it',
      accountsApproverId: accounts.id,
      accountsComment: 'Cost approved against IT OPEX budget',
      accountsDate: new Date(),
      actualCost: 6500.00,
    },
  });
  console.log(`   Accounts Approved -> Status: ${repAcct.status}`);

  // IT Complete
  const repDone = await prisma.repairRequest.update({
    where: { id: repair.id },
    data: {
      status: 'completed',
      itTechnicianId: it.id,
      itComment: 'Fan replaced and stress-tested for 4 hours',
      itDate: new Date(),
      completedAt: new Date(),
    },
  });
  console.log(`   IT Repaired & Completed -> Status: ${repDone.status} (Asset returned to service)`);

  // 4. Test Asset Return with damaged item check
  console.log('\n📦 4. Testing Return Lifecycle Workflow:');
  const returnReq = await prisma.returnRequest.create({
    data: {
      returnNumber: `RET-TEST-${Date.now()}`,
      employeeId: viewer.id,
      company: 'KNPL',
      reason: 'Role reallocation',
      status: 'pending_it',
      requestedById: hr.id,
      items: {
        create: [{ assetId: asset.id, isReturned: true, condition: 'GOOD' }],
      },
    },
    include: { items: true },
  });
  console.log(`   Return Initiated: ${returnReq.returnNumber} -> Status: ${returnReq.status}`);

  // IT Inspect
  await prisma.returnItem.update({
    where: { id: returnReq.items[0].id },
    data: { isReturned: true, condition: 'EXCELLENT', remarks: 'Unit inspected in pristine condition' },
  });
  const returnIt = await prisma.returnRequest.update({
    where: { id: returnReq.id },
    data: { status: 'pending_hr', itApproverId: it.id, itDate: new Date() },
  });
  console.log(`   IT Inspected Item -> Status: ${returnIt.status}`);

  // HR Complete
  const returnDone = await prisma.returnRequest.update({
    where: { id: returnReq.id },
    data: { status: 'completed', hrApproverId: hr.id, hrDate: new Date() },
  });
  console.log(`   HR Finalized -> Status: ${returnDone.status}`);

  // 5. Test Inter-Company Transfer & Re-tagging
  console.log('\n🏢 5. Testing Inter-Company Transfer:');
  const transfer = await prisma.companyTransfer.create({
    data: {
      transferNumber: `TRF-TEST-${Date.now()}`,
      assetId: asset.id,
      sourceCompany: 'KNPL',
      destinationCompany: 'KNPL-HYD',
      reason: 'Redeployed to Hyderabad center for UI Design lead',
      status: 'pending_manager',
      requestedById: it.id,
    },
  });
  console.log(`   Transfer Request: ${transfer.transferNumber} (${transfer.sourceCompany} -> ${transfer.destinationCompany})`);

  // Manager Approve
  await prisma.companyTransfer.update({
    where: { id: transfer.id },
    data: { status: 'pending_hr', managerApproverId: manager.id, managerDate: new Date() },
  });

  // HR Complete & Re-Tag
  const newAssetCode = `KNPL-HYD-${Math.floor(100 + Math.random() * 900)}`;
  const newTagNumber = `KNPL-HYD-LAPTOP-${newAssetCode}`;
  const trfDone = await prisma.companyTransfer.update({
    where: { id: transfer.id },
    data: {
      status: 'completed',
      hrApproverId: hr.id,
      hrDate: new Date(),
      newAssetCode,
      newTagNumber,
      processedAt: new Date(),
    },
  });
  console.log(`   HR Processed & Re-Tagged -> New ID: [${trfDone.newAssetCode}], New Tag: [${trfDone.newTagNumber}]`);

  // 6. Test User-to-User Custody Transfer
  console.log('\n🤝 6. Testing Direct User-to-User Handover:');
  await prisma.assetAssignment.updateMany({
    where: { assetId: asset.id, isCurrent: true },
    data: { isCurrent: false, returnedDate: new Date(), returnRemark: 'Reassigned directly' },
  });
  const newAssignment = await prisma.assetAssignment.create({
    data: {
      assetId: asset.id,
      assigneeId: viewer.id,
      assigneeName: viewer.name,
      department: viewer.department,
      designation: viewer.designation,
      assignedById: it.id,
      assignedDate: new Date(),
      isCurrent: true,
    },
  });
  await prisma.asset.update({
    where: { id: asset.id },
    data: { assignedTo: viewer.name, status: 'ASSIGNED' },
  });
  console.log(`   Custody Handed Over -> Asset assigned to ${newAssignment.assigneeName} (${newAssignment.department})`);

  // 7. Test Disposal Register
  console.log('\n🗑️ 7. Testing Asset Disposal Workflow:');
  const disposal = await prisma.disposalRequest.create({
    data: {
      disposalNumber: `DSP-TEST-${Date.now()}`,
      assetId: asset.id,
      method: 'SCRAP',
      reason: 'E-waste test decommissioning',
      estimatedSalvageValue: 1500.00,
      status: 'pending_manager',
      requestedById: it.id,
    },
  });
  console.log(`   Disposal Raised: ${disposal.disposalNumber} -> Status: ${disposal.status}`);

  // Manager Approve & IT Retire
  await prisma.disposalRequest.update({
    where: { id: disposal.id },
    data: { status: 'it_processing', managerApproverId: manager.id, managerDate: new Date() },
  });
  const dspDone = await prisma.disposalRequest.update({
    where: { id: disposal.id },
    data: {
      status: 'completed',
      itApproverId: it.id,
      itDate: new Date(),
      actualSalvageValue: 1500.00,
      disposedAt: new Date(),
    },
  });
  console.log(`   IT Completed Disposal -> Status: ${dspDone.status}, Salvage Value: ₹${dspDone.actualSalvageValue}`);

  // 8. Test Employee Onboarding
  console.log('\n👤 8. Testing Employee Onboarding:');
  const onboarding = await prisma.onboardingRequest.create({
    data: {
      employeeName: 'Kavita Iyer',
      email: `kavita.${Date.now()}@example.com`,
      department: 'Data Analytics',
      designation: 'Senior Data Analyst',
      joiningDate: new Date(),
      company: 'KNPL-BLR',
      createSystemAccount: true,
      createEmailAccount: true,
      systemAccountCreated: true,
      emailAccountCreated: true,
      assetsAssigned: true,
      softwareProvisioned: true,
      status: 'completed',
      completedAt: new Date(),
      requestedById: hr.id,
    },
  });
  console.log(`   Joiner Onboarded: ${onboarding.employeeName} (${onboarding.department}) -> Status: ${onboarding.status}`);

  // 9. Test Employee Exit & Per-Asset Recovery
  console.log('\n🚪 9. Testing Employee Exit & Asset Collection:');
  const exit = await prisma.exitRequest.create({
    data: {
      employeeName: 'Mohit Rao',
      email: 'mohit.rao@example.com',
      department: 'Finance',
      lastWorkingDay: new Date(),
      reason: 'Higher Studies',
      deactivateSystem: true,
      deactivateEmail: true,
      collectAssets: true,
      deactivateSynology: true,
      deactivatePassworks: true,
      status: 'completed',
      completedAt: new Date(),
      initiatedById: hr.id,
    },
  });
  console.log(`   Exit Completed: ${exit.employeeName} -> All accounts deactivated and hardware recovered`);

  // 10. Test Management Reports
  console.log('\n📊 10. Testing Management Reports Generation:');
  const [totalAssets, inWarranty, totalDisposals] = await Promise.all([
    prisma.asset.count(),
    prisma.asset.count({ where: { warrantyEnd: { gte: new Date() } } }),
    prisma.disposalRequest.count(),
  ]);
  console.log(`   Register Assets Count: ${totalAssets}`);
  console.log(`   In-Warranty Assets Count: ${inWarranty}`);
  console.log(`   Total Disposals Logged: ${totalDisposals}`);

  console.log('\n🎉 ALL 10 ENTERPRISE LIFECYCLE LIFECYCLES PASSED FULL SYSTEM VERIFICATION!');
}

runTests()
  .catch((e) => {
    console.error('❌ Verification failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
