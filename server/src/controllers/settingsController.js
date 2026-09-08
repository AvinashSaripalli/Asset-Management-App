import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';

export const getSettings = async (req, res, next) => {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'general_config' },
    });

    const defaultVal = {
      defaultCurrency: 'INR',
      qrBaseUrl: 'http://localhost:5173/asset-view',
      companies: [
        { code: 'KNPL', name: 'KN Prime Limited (HQ Mumbai)' },
        { code: 'KNPL-BLR', name: 'KN Technologies Bangalore' },
        { code: 'KNPL-HYD', name: 'KN Solutions Hyderabad' },
      ],
    };

    res.status(200).json({
      success: true,
      data: setting ? setting.value : defaultVal,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    const { defaultCurrency, qrBaseUrl, companies } = req.body;

    const current = await prisma.systemSetting.findUnique({
      where: { key: 'general_config' },
    });

    const currentVal = current ? current.value : {};
    const updatedVal = {
      ...currentVal,
      ...(defaultCurrency ? { defaultCurrency } : {}),
      ...(qrBaseUrl ? { qrBaseUrl } : {}),
      ...(companies ? { companies } : {}),
    };

    const saved = await prisma.systemSetting.upsert({
      where: { key: 'general_config' },
      update: { value: updatedVal },
      create: { key: 'general_config', value: updatedVal },
    });

    await logActivity({
      userId: req.user.id,
      action: 'SETTINGS_UPDATED',
      entityType: 'SETTINGS',
      entityId: 'general_config',
      details: updatedVal,
    });

    res.status(200).json({ success: true, data: saved.value, message: 'Settings saved successfully' });
  } catch (error) {
    next(error);
  }
};
