import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';
import { getEmailConfig, sendTestEmail } from '../services/emailService.js';

export const getSettings = async (req, res, next) => {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'general_config' },
    });

    const defaultOrigin = req.headers.origin || `${req.protocol}://${req.get('host')}`;

    const defaultVal = {
      defaultCurrency: 'INR',
      qrBaseUrl: `${defaultOrigin}/asset-view`,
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

export const getEmailSettings = async (req, res, next) => {
  try {
    const config = await getEmailConfig();
    const { pass, ...safe } = config;
    res.status(200).json({
      success: true,
      data: { ...safe, passwordSet: Boolean(pass) },
    });
  } catch (error) {
    next(error);
  }
};

export const updateEmailSettings = async (req, res, next) => {
  try {
    const { host, port, user, pass, from, secure } = req.body;

    const current = await prisma.systemSetting.findUnique({
      where: { key: 'email_config' },
    });
    const currentVal = current?.value || {};

    const updatedVal = {
      ...currentVal,
      ...(host !== undefined ? { host: String(host).trim() } : {}),
      ...(port !== undefined ? { port: Number(port) || 587 } : {}),
      ...(user !== undefined ? { user: String(user).trim() } : {}),
      ...(from !== undefined ? { from: String(from).trim() } : {}),
      ...(typeof secure === 'boolean' ? { secure } : {}),
    };

    // Only overwrite the password when a non-empty value is provided.
    const trimmedPass = pass !== undefined && pass !== null ? String(pass).trim() : '';
    if (trimmedPass !== '') {
      updatedVal.pass = trimmedPass;
    }

    const saved = await prisma.systemSetting.upsert({
      where: { key: 'email_config' },
      update: { value: updatedVal },
      create: { key: 'email_config', value: updatedVal },
    });

    const { pass: _pass, ...safe } = saved.value;

    await logActivity({
      userId: req.user.id,
      action: 'EMAIL_SETTINGS_UPDATED',
      entityType: 'SETTINGS',
      entityId: 'email_config',
      details: { host: updatedVal.host, user: updatedVal.user },
    });

    res.status(200).json({ success: true, data: { ...safe, passwordSet: Boolean(updatedVal.pass) }, message: 'Email settings saved' });
  } catch (error) {
    next(error);
  }
};

export const sendTestEmailHandler = async (req, res, next) => {
  try {
    if (!req.user?.email) {
      return res.status(400).json({ success: false, message: 'Your account has no email address' });
    }
    const result = await sendTestEmail(req.user.email);
    if (result.success) {
      return res.status(200).json({ success: true, message: `Test email sent to ${req.user.email}` });
    }
    res.status(400).json({ success: false, message: result.error || 'Failed to send test email' });
  } catch (error) {
    next(error);
  }
};
