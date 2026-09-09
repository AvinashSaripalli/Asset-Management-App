import nodemailer from 'nodemailer';
import prisma from '../config/db.js';

const EMAIL_CONFIG_KEY = 'email_config';

/**
 * Merge stored SMTP config with environment-variable fallbacks.
 * Prefers values saved in the database; env vars bootstrap the defaults.
 */
export async function getEmailConfig() {
  const env = {
    host: process.env.SMTP_HOST || '',
    port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || process.env.SMTP_USER || '',
    secure: process.env.SMTP_SECURE === 'true',
  };

  let stored = {};
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: EMAIL_CONFIG_KEY },
    });
    if (setting?.value) stored = setting.value;
  } catch (error) {
    console.error('Failed to load email config:', error.message);
  }

  return {
    host: stored.host || env.host,
    port: stored.port || env.port,
    user: stored.user || env.user,
    pass: stored.pass || env.pass,
    from: stored.from || env.from,
    secure: typeof stored.secure === 'boolean' ? stored.secure : env.secure,
  };
}

export function isEmailConfigured(config) {
  return Boolean(config && config.host);
}

/**
 * Send an email. Never throws — failures are logged and returned.
 */
export async function sendEmail({ to, subject, text, html }) {
  if (!to) {
    console.warn('sendEmail skipped: no recipient');
    return { success: false, error: 'No recipient' };
  }

  let config;
  try {
    config = await getEmailConfig();
  } catch (error) {
    console.error('sendEmail failed to load config:', error.message);
    return { success: false, error: error.message };
  }

  if (!isEmailConfigured(config)) {
    console.info('sendEmail skipped: SMTP not configured');
    return { success: false, error: 'SMTP not configured' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: config.user ? { user: config.user, pass: config.pass } : undefined,
    });

    await transporter.sendMail({
      from: config.from || config.user,
      to,
      subject,
      text,
      html,
    });

    return { success: true };
  } catch (error) {
    console.error('Email send failed:', error.message);
    return { success: false, error: error.message };
  }
}

function brand() {
  return {
    app: 'KN AssetFlow',
    tagline: 'Enterprise Fixed Asset Management',
  };
}

/**
 * Compose a branded HTML email from an in-app notification shape.
 */
export function buildNotificationEmail(notification) {
  const { app, tagline } = brand();
  const typeLabel = (notification.type || 'NOTIFICATION').replace(/_/g, ' ').toLowerCase();

  const html = `
    <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#f4f5f7;padding:24px;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:#0f172a;padding:20px 24px;color:#fff;">
          <div style="font-size:16px;font-weight:800;letter-spacing:0.5px;">${app}</div>
          <div style="font-size:11px;color:#94a3b8;letter-spacing:1px;text-transform:uppercase;">${tagline}</div>
        </div>
        <div style="padding:24px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#6366f1;">${typeLabel}</p>
          <h2 style="margin:0 0 12px;font-size:17px;color:#0f172a;">${notification.title}</h2>
          <p style="margin:0 0 4px;font-size:14px;line-height:1.55;color:#475569;">${notification.message}</p>
          <p style="margin:0 0 0;font-size:11px;color:#94a3b8;">AssetFlow Notification · ${new Date().toLocaleString()}</p>
        </div>
      </div>
    </div>
  `;

  const text = `${notification.title}\n\n${notification.message}\n\n— ${app} (${tagline})`;

  return { subject: `${notification.title}`, html, text };
}

/**
 * Send a notification as an email to a user. Fire-friendly, never throws.
 */
export async function sendNotificationEmail(user, notification) {
  if (!user?.email) return { success: false, error: 'User has no email' };

  const { subject, html, text } = buildNotificationEmail(notification);
  return sendEmail({ to: user.email, subject, html, text });
}

/**
 * Send a connectivity test email. Never throws.
 */
export async function sendTestEmail(to) {
  const { subject, html, text } = buildNotificationEmail({
    type: 'TEST',
    title: 'AssetFlow SMTP Test',
    message: 'Your email configuration is working. Notifications will now be delivered here.',
  });
  return sendEmail({ to, subject, html, text });
}