import { basePrisma } from '../config/db.js';
import { runWithTenant } from '../config/tenantContext.js';
import { sha256 } from '../utils/deviceKeys.js';

export async function authenticateDevice(req, res, next) {
  try {
    const raw = req.headers['x-device-key'];
    if (!raw || typeof raw !== 'string') {
      return res.status(401).json({ message: 'Device key required' });
    }
    const deviceKeyHash = sha256(raw.trim());
    const device = await basePrisma.agentDevice.findUnique({ where: { deviceKeyHash } });
    if (!device || device.status !== 'ACTIVE') {
      return res.status(401).json({ message: 'Invalid or revoked device key' });
    }

    req.device = device;
    req.organizationId = device.organizationId;
    const context = {
      actorOrgId: device.organizationId,
      activeOrgId: device.organizationId,
      userId: null,
      isMsp: false,
      deviceId: device.id,
    };

    return runWithTenant(context, () => next());
  } catch (err) {
    return next(err);
  }
}
