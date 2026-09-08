import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';

export const getOnboardings = async (req, res, next) => {
  try {
    const { status, company, search } = req.query;
    const AND = [];

    if (status) AND.push({ status });
    if (company) AND.push({ company });
    if (search) {
      AND.push({
        OR: [
          { employeeName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { department: { contains: search, mode: 'insensitive' } },
          { designation: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    const where = AND.length ? { AND } : {};
    const list = await prisma.onboardingRequest.findMany({
      where,
      include: {
        requestedBy: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, data: list });
  } catch (error) {
    next(error);
  }
};

export const getOnboardingById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const item = await prisma.onboardingRequest.findUnique({
      where: { id },
      include: { requestedBy: true },
    });
    if (!item) return res.status(404).json({ message: 'Onboarding record not found' });
    res.status(200).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

export const createOnboarding = async (req, res, next) => {
  try {
    const {
      employeeName,
      email,
      phone,
      department,
      designation,
      location,
      joiningDate,
      company,
      managerName,
      hrNotes,
      createSystemAccount,
      createEmailAccount,
      assetRequirement,
      softwareRequirement,
    } = req.body;

    if (!employeeName || !email || !department || !designation || !joiningDate) {
      return res.status(400).json({ message: 'Missing required onboarding employee details' });
    }

    const created = await prisma.onboardingRequest.create({
      data: {
        employeeName,
        email,
        phone: phone || null,
        department,
        designation,
        location: location || null,
        joiningDate: new Date(joiningDate),
        company: company || 'KNPL',
        managerName: managerName || null,
        hrNotes: hrNotes || null,
        createSystemAccount: createSystemAccount !== false,
        createEmailAccount: createEmailAccount !== false,
        assetRequirement: assetRequirement || null,
        softwareRequirement: softwareRequirement || null,
        status: 'pending',
        requestedById: req.user.id,
      },
      include: { requestedBy: true },
    });

    await logActivity({
      userId: req.user.id,
      action: 'ONBOARDING_CREATED',
      entityType: 'ONBOARDING',
      entityId: created.id,
      details: { employeeName, email, department },
    });

    res.status(201).json({ success: true, data: created, message: `Onboarding ticket for ${employeeName} initiated` });
  } catch (error) {
    next(error);
  }
};

export const updateOnboardingChecklist = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      systemAccountCreated,
      emailAccountCreated,
      assetsAssigned,
      softwareProvisioned,
      status,
      hrNotes,
    } = req.body;

    const existing = await prisma.onboardingRequest.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Onboarding record not found' });

    const data = {};
    if (systemAccountCreated !== undefined) data.systemAccountCreated = Boolean(systemAccountCreated);
    if (emailAccountCreated !== undefined) data.emailAccountCreated = Boolean(emailAccountCreated);
    if (assetsAssigned !== undefined) data.assetsAssigned = Boolean(assetsAssigned);
    if (softwareProvisioned !== undefined) data.softwareProvisioned = Boolean(softwareProvisioned);
    if (hrNotes !== undefined) data.hrNotes = hrNotes;

    if (status) {
      data.status = status;
      if (status === 'completed') data.completedAt = new Date();
    } else if (existing.status === 'pending') {
      data.status = 'in_progress';
    }

    const updated = await prisma.onboardingRequest.update({
      where: { id },
      data,
      include: { requestedBy: true },
    });

    await logActivity({
      userId: req.user.id,
      action: 'ONBOARDING_CHECKLIST_UPDATED',
      entityType: 'ONBOARDING',
      entityId: updated.id,
      details: data,
    });

    res.status(200).json({ success: true, data: updated, message: 'Onboarding checklist updated' });
  } catch (error) {
    next(error);
  }
};
