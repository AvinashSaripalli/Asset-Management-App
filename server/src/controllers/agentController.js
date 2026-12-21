import { z } from 'zod';
import fs from 'node:fs/promises';
import prisma, { basePrisma, applyTenantSettings } from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
import { randomToken, sha256 } from '../utils/deviceKeys.js';
import { buildPersonalizedExe, buildPersonalizedMsi } from '../services/agentMsiService.js';
import { env } from '../config/env.js';
import { formatAssetCode, deriveAssetPrefix } from '../domain/assetCode.js';
import { notifyRoles } from '../utils/notify.js';

function agentServerUrl(req) {
  if (env.AGENT_PUBLIC_URL) return env.AGENT_PUBLIC_URL.trim().replace(/\/+$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

const createEnrollmentSchema = z.object({
  name: z.string().trim().max(80).optional().nullable(),
  expiresInHours: z.coerce.number().int().min(1).max(24 * 30).default(24),
});

const enrollSchema = z.object({
  enrollmentToken: z.string().trim().min(16),
  device: z.object({
    hostname: z.string().trim().max(255).optional().nullable(),
    domain: z.string().trim().max(255).optional().nullable(),
    serialNumber: z.string().trim().max(255).optional().nullable(),
    smbiosUuid: z.string().trim().max(255).optional().nullable(),
    manufacturer: z.string().trim().max(255).optional().nullable(),
    model: z.string().trim().max(255).optional().nullable(),
    osName: z.string().trim().max(255).optional().nullable(),
    osVersion: z.string().trim().max(255).optional().nullable(),
    architecture: z.string().trim().max(64).optional().nullable(),
    agentVersion: z.string().trim().max(64).optional().nullable(),
    lastUser: z.string().trim().max(255).optional().nullable(),
  }).default({}),
});

const heartbeatSchema = z.object({
  hostname: z.string().trim().max(255).optional().nullable(),
  agentVersion: z.string().trim().max(64).optional().nullable(),
  lastUser: z.string().trim().max(255).optional().nullable(),
});

const snapshotSchema = z.object({
  collectedAt: z.coerce.date().optional(),
  schemaVersion: z.coerce.number().int().min(1).max(10).default(1),
  inventory: z.record(z.any()),
});

function stripNulls(v) {
  return typeof v === 'string' ? v.replace(/\u0000/g, '').trim() : v;
}

function clean(v) {
  const s = typeof v === 'string' ? stripNulls(v) : v;
  return s ? s : null;
}

function sanitizeJson(value) {
  if (typeof value === 'string') return stripNulls(value);
  if (Array.isArray(value)) return value.map(sanitizeJson);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[stripNulls(k)] = sanitizeJson(v);
    return out;
  }
  return value;
}

function deviceSummary(d) {
  return {
    id: d.id,
    hostname: d.hostname,
    serialNumber: d.serialNumber,
    smbiosUuid: d.smbiosUuid,
    manufacturer: d.manufacturer,
    model: d.model,
    osName: d.osName,
    osVersion: d.osVersion,
    agentVersion: d.agentVersion,
    lastIp: d.lastIp,
    lastUser: d.lastUser,
    status: d.status,
    enrolledAt: d.enrolledAt,
    lastSeenAt: d.lastSeenAt,
    lastSnapshotAt: d.lastSnapshotAt,
    assetId: d.assetId,
  };
}

async function findEnrollmentByToken(rawToken) {
  const tokenHash = sha256(rawToken);
  return basePrisma.agentEnrollmentToken.findUnique({ where: { tokenHash } });
}

async function resolveLinkedAsset(tx, organizationId, device) {
  const serial = clean(device.serialNumber);
  const uuid = clean(device.smbiosUuid);
  if (serial) {
    const bySerial = await tx.asset.findFirst({ where: { organizationId, serialNumber: { equals: serial, mode: 'insensitive' }, archivedAt: null } });
    if (bySerial) return bySerial;
  }
  if (uuid) {
    const byTag = await tx.asset.findFirst({ where: { organizationId, tagNumber: { equals: uuid, mode: 'insensitive' }, archivedAt: null } });
    if (byTag) return byTag;
  }
  return null;
}

function snapshotAssetPatch(inv) {
  const id = inv?.identity || {};
  const os = inv?.os || {};
  const hw = inv?.hardware || {};
  return {
    name: clean(id.hostname) || undefined,
    serialNumber: clean(id.serialNumber) || undefined,
    brand: clean(hw.manufacturer) || clean(hw.brand) || undefined,
    model: clean(hw.model) || undefined,
    notes: clean(os.caption || os.osName) ? `OS: ${clean(os.caption || os.osName)} ${clean(os.version || '')}`.trim() : undefined,
  };
}

const PLACEHOLDER_SERIALS = /^(to be filled by o\.e\.m\.?|default string|none|n\/a|unknown|0{4,}|system serial number)$/i;

function usableSerial(value) {
  const s = clean(value);
  if (!s) return null;
  if (PLACEHOLDER_SERIALS.test(s)) return null;
  return s;
}

function discoveredSpecs(inv) {
  const cpu = inv?.cpu || {};
  const mem = inv?.memory || {};
  const os = inv?.os || {};
  const hw = inv?.hardware || {};
  const disks = Array.isArray(inv?.disks) ? inv.disks : [];
  return {
    discovered: true,
    manufacturer: clean(hw.manufacturer),
    model: clean(hw.model),
    cpu: clean(cpu.name),
    cores: cpu.cores ?? null,
    threads: cpu.logicalProcessors ?? null,
    ramGb: mem.totalGb ?? null,
    os: clean(os.caption || os.name),
    osVersion: clean(os.version),
    disks: disks.slice(0, 6).map((d) => ({ model: clean(d.model), sizeGb: d.sizeGb ?? null })),
  };
}

async function allocateAssetCode(tx, org) {
  const prefix = deriveAssetPrefix(org.slug);
  const rows = await tx.$queryRaw`
    INSERT INTO "AssetSequence" ("organizationId", "lastValue")
    VALUES (${org.id}, 1)
    ON CONFLICT ("organizationId")
    DO UPDATE SET "lastValue" = "AssetSequence"."lastValue" + 1
    RETURNING "lastValue"`;
  let sequence = Number(rows[0].lastValue);
  while (true) {
    const candidate = formatAssetCode(prefix, sequence);
    const existing = await tx.asset.findFirst({ where: { organizationId: org.id, assetCode: candidate }, select: { id: true } });
    if (!existing) return candidate;
    const bumped = await tx.$queryRaw`
      UPDATE "AssetSequence" SET "lastValue" = "lastValue" + 1
      WHERE "organizationId" = ${org.id} RETURNING "lastValue"`;
    sequence = Number(bumped[0].lastValue);
  }
}

/**
 * Find an asset for a device, or create one when autoRegistration is enabled.
 * Matching order: serial, then tag = SMBIOS UUID, then name = hostname.
 */
async function resolveOrCreateAsset(tx, organizationId, device, inv, { autoRegister = true } = {}) {
  const serial = usableSerial(device.serialNumber);
  const uuid = clean(device.smbiosUuid);
  const hostname = clean(device.hostname);

  if (serial) {
    const bySerial = await tx.asset.findFirst({ where: { organizationId, serialNumber: { equals: serial, mode: 'insensitive' }, archivedAt: null } });
    if (bySerial) return { asset: bySerial, created: false };
  }
  if (uuid) {
    const byTag = await tx.asset.findFirst({ where: { organizationId, tagNumber: { equals: uuid, mode: 'insensitive' }, archivedAt: null } });
    if (byTag) return { asset: byTag, created: false };
  }
  if (hostname) {
    const byName = await tx.asset.findFirst({ where: { organizationId, name: { equals: hostname, mode: 'insensitive' }, archivedAt: null } });
    if (byName) return { asset: byName, created: false };
  }
  if (!autoRegister) return { asset: null, created: false };

  const org = await tx.organization.findUnique({ where: { id: organizationId }, select: { id: true, slug: true, currency: true } });
  if (!org) return { asset: null, created: false };

  const category = await tx.category.findFirst({ where: { organizationId }, orderBy: { createdAt: 'asc' }, select: { id: true } });
  if (!category) return { asset: null, created: false, reason: 'no-category' };

  // Serial/tag already occupied (possibly by an archived asset): leave unlinked for manual linking.
  if (serial) {
    const occupied = await tx.asset.findFirst({ where: { organizationId, serialNumber: { equals: serial, mode: 'insensitive' } }, select: { id: true } });
    if (occupied) return { asset: null, created: false, reason: 'conflict' };
  }
  if (uuid) {
    const occupied = await tx.asset.findFirst({ where: { organizationId, tagNumber: { equals: uuid, mode: 'insensitive' } }, select: { id: true } });
    if (occupied) return { asset: null, created: false, reason: 'conflict' };
  }

  const assetCode = await allocateAssetCode(tx, org);
  const hw = inv?.hardware || {};
  const os = inv?.os || {};
  const specs = discoveredSpecs(inv);
  const asset = await tx.asset.create({
    data: {
      organizationId,
      assetCode,
      tagNumber: uuid || assetCode,
      serialNumber: serial,
      name: hostname || `Endpoint ${assetCode}`,
      brand: clean(hw.manufacturer) || null,
      model: clean(hw.model) || null,
      categoryId: category.id,
      status: 'AVAILABLE',
      condition: 'GOOD',
      currency: org.currency || 'INR',
      notes: clean(os.caption || os.name) ? `Auto-discovered endpoint. OS: ${clean(os.caption || os.name)} ${clean(os.version || '')}`.trim() : 'Auto-discovered endpoint',
      specs,
    },
  });
  return { asset, created: true };
}


async function issueEnrollment(req, { name, expiresInHours = 24 }) {
  const rawToken = `enroll_${randomToken(24)}`;
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
  const enrollment = await withTransaction(req.organizationId, async (tx) => {
    const row = await tx.agentEnrollmentToken.create({
      data: {
        organizationId: req.organizationId,
        name: clean(name),
        tokenHash,
        createdById: req.user.id,
        expiresAt,
      },
    });
    await recordAudit({
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'DEVICE_ENROLLMENT_CREATED',
      entityType: 'AGENT_ENROLLMENT_TOKEN',
      entityId: row.id,
      summary: `Created device enrollment token${row.name ? ` (${row.name})` : ''}`,
      ipAddress: req.ip,
    }, tx);
    return row;
  });
  return { enrollment, rawToken };
}

export const createEnrollmentToken = async (req, res, next) => {
  try {
    const data = createEnrollmentSchema.parse(req.body);
    const { enrollment, rawToken } = await issueEnrollment(req, data);
    res.status(201).json({
      enrollment: { id: enrollment.id, name: enrollment.name, expiresAt: enrollment.expiresAt, createdAt: enrollment.createdAt },
      enrollmentToken: rawToken,
    });
  } catch (err) { next(err); }
};

function buildPersonalizedInstallerCmd(serverUrl, enrollToken) {
  return `@echo off\r
setlocal\r
set "SERVER=${serverUrl}"\r
set "TOKEN=${enrollToken}"\r
net session >nul 2>&1\r
if %errorlevel% neq 0 (\r
  echo Requesting administrator access...\r
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"\r
  exit /b\r
)\r
set "DEST=%TEMP%\\asset-agent.ps1"\r
echo Downloading Asset Agent...\r
powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri '%SERVER%/api/agent/download/agent.ps1' -OutFile '%DEST%' -UseBasicParsing"\r
if errorlevel 1 (echo Download failed. Check server is reachable: %SERVER% & pause & exit /b 1)\r
echo Installing Asset Agent...\r
powershell -NoProfile -ExecutionPolicy Bypass -File "%DEST%" -ServerUrl "%SERVER%" -EnrollmentToken "%TOKEN%" -Once\r
if errorlevel 1 (echo Install failed. & pause & exit /b 1)\r
echo.\r
echo Done. This device is now enrolled and will report to AssetFlow.\r
pause\r
`;
}

export const downloadEnrollmentMsi = async (req, res, next) => {
  try {
    const data = createEnrollmentSchema.parse(req.body || {});
    const issued = await issueEnrollment(req, data);
    const serverUrl = agentServerUrl(req);
    const outName = `AssetAgent-${issued.enrollment.id}.msi`;
    try {
      const outFile = await buildPersonalizedMsi({ serverUrl, enrollToken: issued.rawToken, outName });
      return res.download(outFile, 'AssetAgent-Installer.msi', async () => { await fs.unlink(outFile).catch(() => {}); });
    } catch (buildErr) {
      const cmd = buildPersonalizedInstallerCmd(serverUrl, issued.rawToken);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment; filename="Install-AssetAgent.cmd"');
      res.setHeader('X-Installer-Fallback', 'cmd');
      return res.status(200).send(cmd);
    }
  } catch (err) { next(err); }
};

export const downloadEnrollmentExe = async (req, res, next) => {
  try {
    const data = createEnrollmentSchema.parse(req.body || {});
    const issued = await issueEnrollment(req, data);
    const serverUrl = agentServerUrl(req);
    const outName = `AssetAgent-${issued.enrollment.id}.exe`;
    try {
      const outFile = await buildPersonalizedExe({ serverUrl, enrollToken: issued.rawToken, outName });
      return res.download(outFile, 'AssetAgent-Installer.exe', async () => { await fs.unlink(outFile).catch(() => {}); });
    } catch (buildErr) {
      const cmd = buildPersonalizedInstallerCmd(serverUrl, issued.rawToken);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment; filename="Install-AssetAgent.cmd"');
      res.setHeader('X-Installer-Fallback', 'cmd');
      return res.status(200).send(cmd);
    }
  } catch (err) { next(err); }
};

export const listEnrollmentTokens = async (req, res, next) => {
  try {
    const items = await prisma.agentEnrollmentToken.findMany({
      where: { organizationId: req.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { id: true, name: true, expiresAt: true, usedAt: true, usedByDeviceId: true, createdAt: true, createdBy: { select: { id: true, name: true, email: true } } },
    });
    res.json({ items });
  } catch (err) { next(err); }
};

export const listAgentDevices = async (req, res, next) => {
  try {
    const { search = '', status = '' } = req.query;
    const where = {
      organizationId: req.organizationId,
      ...(status ? { status } : {}),
      ...(search ? { OR: [
        { hostname: { contains: String(search), mode: 'insensitive' } },
        { serialNumber: { contains: String(search), mode: 'insensitive' } },
        { smbiosUuid: { contains: String(search), mode: 'insensitive' } },
        { model: { contains: String(search), mode: 'insensitive' } },
        { lastUser: { contains: String(search), mode: 'insensitive' } },
      ] } : {}),
    };
    const items = await prisma.agentDevice.findMany({
      where,
      orderBy: [{ lastSeenAt: 'desc' }, { enrolledAt: 'desc' }],
      take: 200,
      include: { asset: { select: { id: true, assetCode: true, name: true, status: true } } },
    });
    res.json({ items: items.map((d) => ({ ...deviceSummary(d), asset: d.asset })) });
  } catch (err) { next(err); }
};

export const getAgentDevice = async (req, res, next) => {
  try {
    const device = await prisma.agentDevice.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId },
      include: {
        asset: { select: { id: true, assetCode: true, name: true, status: true, serialNumber: true } },
        snapshots: { orderBy: { collectedAt: 'desc' }, take: 10, select: { id: true, collectedAt: true, schemaVersion: true, hash: true, payload: true, createdAt: true } },
      },
    });
    if (!device) return res.status(404).json({ message: 'Device not found' });
    const latestSnapshot = device.snapshots[0] || null;
    res.json({ device: { ...deviceSummary(device), asset: device.asset }, latestSnapshot, snapshots: device.snapshots.map(({ payload, ...s }) => s) });
  } catch (err) { next(err); }
};

export const revokeAgentDevice = async (req, res, next) => {
  try {
    const result = await withTransaction(req.organizationId, async (tx) => {
      const existing = await tx.agentDevice.findFirst({ where: { id: req.params.id, organizationId: req.organizationId } });
      if (!existing) { const e = new Error('Device not found'); e.statusCode = 404; throw e; }
      const device = await tx.agentDevice.update({ where: { id: existing.id }, data: { status: 'REVOKED' } });
      await recordAudit({
        organizationId: req.organizationId,
        actorId: req.user.id,
        action: 'DEVICE_REVOKED',
        entityType: 'AGENT_DEVICE',
        entityId: device.id,
        summary: `Revoked agent device ${device.hostname || device.id}`,
        ipAddress: req.ip,
      }, tx);
      return device;
    });
    res.json({ device: deviceSummary(result) });
  } catch (err) { next(err); }
};

const linkAssetSchema = z.object({
  assetId: z.string().uuid('Select a valid asset'),
});

export const linkDeviceAsset = async (req, res, next) => {
  try {
    const { assetId } = linkAssetSchema.parse(req.body);
    const result = await withTransaction(req.organizationId, async (tx) => {
      const device = await tx.agentDevice.findFirst({ where: { id: req.params.id, organizationId: req.organizationId } });
      if (!device) { const e = new Error('Device not found'); e.statusCode = 404; throw e; }
      const asset = await tx.asset.findFirst({ where: { id: assetId, organizationId: req.organizationId, archivedAt: null } });
      if (!asset) { const e = new Error('Asset not found'); e.statusCode = 404; throw e; }
      const other = await tx.agentDevice.findFirst({ where: { assetId, organizationId: req.organizationId, NOT: { id: device.id } } });
      if (other) { const e = new Error(`Asset is already linked to device ${other.hostname || other.id}`); e.statusCode = 409; throw e; }
      const updated = await tx.agentDevice.update({ where: { id: device.id }, data: { assetId } });
      await recordAudit({
        organizationId: req.organizationId, actorId: req.user.id, action: 'DEVICE_ASSET_LINKED', entityType: 'AGENT_DEVICE', entityId: device.id,
        summary: `Linked device ${device.hostname || device.id} to asset ${asset.assetCode}`,
        changes: { assetId, assetCode: asset.assetCode }, ipAddress: req.ip,
      }, tx);
      return { device: updated, asset };
    });
    res.json({ device: deviceSummary(result.device), asset: { id: result.asset.id, assetCode: result.asset.assetCode, name: result.asset.name, status: result.asset.status } });
  } catch (err) { next(err); }
};

export const unlinkDeviceAsset = async (req, res, next) => {
  try {
    const result = await withTransaction(req.organizationId, async (tx) => {
      const device = await tx.agentDevice.findFirst({ where: { id: req.params.id, organizationId: req.organizationId }, include: { asset: { select: { id: true, assetCode: true } } } });
      if (!device) { const e = new Error('Device not found'); e.statusCode = 404; throw e; }
      const updated = await tx.agentDevice.update({ where: { id: device.id }, data: { assetId: null } });
      await recordAudit({
        organizationId: req.organizationId, actorId: req.user.id, action: 'DEVICE_ASSET_UNLINKED', entityType: 'AGENT_DEVICE', entityId: device.id,
        summary: `Unlinked device ${device.hostname || device.id}${device.asset ? ` from asset ${device.asset.assetCode}` : ''}`,
        changes: { previousAssetId: device.asset?.id || null }, ipAddress: req.ip,
      }, tx);
      return updated;
    });
    res.json({ device: deviceSummary(result) });
  } catch (err) { next(err); }
};

export const enrollDevice = async (req, res, next) => {
  try {
    const data = enrollSchema.parse(req.body);
    const enrollment = await findEnrollmentByToken(data.enrollmentToken);
    if (!enrollment) return res.status(401).json({ message: 'Invalid enrollment token' });
    if (enrollment.usedAt) return res.status(409).json({ message: 'Enrollment token already used' });
    if (enrollment.expiresAt < new Date()) return res.status(410).json({ message: 'Enrollment token expired' });

    const rawDeviceKey = `devk_${randomToken(32)}`;
    const deviceKeyHash = sha256(rawDeviceKey);
    const d = data.device;
    const ip = req.ip || null;

    const result = await basePrisma.$transaction(async (tx) => {
      await applyTenantSettings(tx, { actorOrgId: enrollment.organizationId, activeOrgId: enrollment.organizationId, userId: null, isMsp: false });
      const fresh = await tx.agentEnrollmentToken.findUnique({ where: { id: enrollment.id } });
      if (!fresh || fresh.usedAt || fresh.expiresAt < new Date()) {
        const e = new Error('Enrollment token is no longer valid'); e.statusCode = 409; throw e;
      }
      const serial = clean(d.serialNumber);
      const smbiosUuid = clean(d.smbiosUuid);
      let device = null;
      if (smbiosUuid) device = await tx.agentDevice.findFirst({ where: { organizationId: enrollment.organizationId, smbiosUuid } });
      if (!device && serial) device = await tx.agentDevice.findFirst({ where: { organizationId: enrollment.organizationId, serialNumber: serial } });

      const { asset, created: assetCreated } = await resolveOrCreateAsset(tx, enrollment.organizationId, d, {
        hardware: d,
        os: { caption: d.osName, version: d.osVersion },
      });
      const payload = {
        organizationId: enrollment.organizationId,
        deviceKeyHash,
        hostname: clean(d.hostname),
        domain: clean(d.domain),
        serialNumber: serial,
        smbiosUuid,
        manufacturer: clean(d.manufacturer),
        model: clean(d.model),
        osName: clean(d.osName),
        osVersion: clean(d.osVersion),
        architecture: clean(d.architecture),
        agentVersion: clean(d.agentVersion),
        lastUser: clean(d.lastUser),
        lastIp: ip,
        lastSeenAt: new Date(),
        status: 'ACTIVE',
        ...(asset ? { assetId: asset.id } : {}),
      };

      if (device) {
        device = await tx.agentDevice.update({ where: { id: device.id }, data: payload });
      } else {
        device = await tx.agentDevice.create({ data: payload });
      }

      await tx.agentEnrollmentToken.update({ where: { id: fresh.id }, data: { usedAt: new Date(), usedByDeviceId: device.id } });
      if (assetCreated) {
        await recordAudit({
          organizationId: enrollment.organizationId,
          actorId: fresh.createdById,
          action: 'ASSET_CREATED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Auto-registered asset ${asset.assetCode} from agent device ${device.hostname || device.id}`,
          changes: { assetCode: asset.assetCode, serialNumber: asset.serialNumber },
          ipAddress: ip,
        }, tx);
      }
      await recordAudit({
        organizationId: enrollment.organizationId,
        actorId: fresh.createdById,
        action: 'DEVICE_ENROLLED',
        entityType: 'AGENT_DEVICE',
        entityId: device.id,
        summary: `Agent enrolled device ${device.hostname || serial || device.id}`,
        changes: { hostname: device.hostname, serialNumber: device.serialNumber, smbiosUuid: device.smbiosUuid },
        ipAddress: ip,
      }, tx);
      return device;
    });

    res.status(201).json({
      device: deviceSummary(result),
      deviceKey: rawDeviceKey,
      config: { heartbeatIntervalSeconds: 300, snapshotIntervalSeconds: 86400 },
    });
  } catch (err) { next(err); }
};

export const heartbeat = async (req, res, next) => {
  try {
    const data = heartbeatSchema.parse(req.body || {});
    const device = await withTransaction(req.device.organizationId, async (tx) => {
      const updated = await tx.agentDevice.update({
        where: { id: req.device.id },
        data: {
          lastSeenAt: new Date(),
          lastIp: req.ip || req.device.lastIp,
          hostname: clean(data.hostname) ?? req.device.hostname,
          agentVersion: clean(data.agentVersion) ?? req.device.agentVersion,
          lastUser: clean(data.lastUser) ?? req.device.lastUser,
        },
      });
      return updated;
    });
    res.json({ ok: true, device: deviceSummary(device), serverTime: new Date().toISOString() });
  } catch (err) { next(err); }
};

export const ingestSnapshot = async (req, res, next) => {
  try {
    const data = snapshotSchema.parse(req.body);
    const inv = sanitizeJson(data.inventory || {});
    const hash = sha256(JSON.stringify(inv));
    const collectedAt = data.collectedAt || new Date();
    const identity = inv.identity || {};
    const hw = inv.hardware || {};
    const os = inv.os || {};
    const ip = req.ip || null;

    const result = await withTransaction(req.device.organizationId, async (tx) => {
      const existing = await tx.deviceSnapshot.findUnique({ where: { deviceId_hash: { deviceId: req.device.id, hash } } });
      if (existing) {
        await tx.agentDevice.update({ where: { id: req.device.id }, data: { lastSeenAt: new Date(), lastIp: ip } });
        return { snapshot: existing, deduped: true };
      }
      const snapshot = await tx.deviceSnapshot.create({
        data: {
          organizationId: req.device.organizationId,
          deviceId: req.device.id,
          collectedAt,
          schemaVersion: data.schemaVersion,
          payload: inv,
          hash,
        },
      });
      const device = await tx.agentDevice.update({
        where: { id: req.device.id },
        data: {
          lastSeenAt: new Date(),
          lastSnapshotAt: collectedAt,
          lastIp: ip,
          hostname: clean(identity.hostname) ?? req.device.hostname,
          domain: clean(identity.domain) ?? req.device.domain,
          serialNumber: clean(identity.serialNumber) ?? req.device.serialNumber,
          smbiosUuid: clean(identity.smbiosUuid) ?? req.device.smbiosUuid,
          manufacturer: clean(hw.manufacturer) ?? req.device.manufacturer,
          model: clean(hw.model) ?? req.device.model,
          osName: clean(os.name || os.caption) ?? req.device.osName,
          osVersion: clean(os.version) ?? req.device.osVersion,
          architecture: clean(os.architecture) ?? req.device.architecture,
          agentVersion: clean(inv.agent?.version) ?? req.device.agentVersion,
          lastUser: clean(identity.currentUser) ?? req.device.lastUser,
        },
      });

      let linkedAssetId = device.assetId;
      if (!linkedAssetId) {
        const { asset, created } = await resolveOrCreateAsset(tx, req.device.organizationId, device, inv);
        if (asset) {
          linkedAssetId = asset.id;
          await tx.agentDevice.update({ where: { id: device.id }, data: { assetId: asset.id } });
          if (created) {
            await recordAudit({
              organizationId: req.device.organizationId, actorId: null, action: 'ASSET_CREATED', entityType: 'ASSET', entityId: asset.id,
              summary: `Auto-registered asset ${asset.assetCode} from agent device ${device.hostname || device.id}`,
              changes: { assetCode: asset.assetCode, serialNumber: asset.serialNumber }, ipAddress: ip,
            }, tx);
          }
        }
      }

      if (linkedAssetId) {
        const patch = snapshotAssetPatch(inv);
        const assetData = {};
        for (const [k, v] of Object.entries(patch)) if (v !== undefined) assetData[k] = v;
        const prevAsset = await tx.asset.findUnique({ where: { id: linkedAssetId }, select: { assetCode: true, specs: true } });
        const newSpecs = discoveredSpecs(inv);
        assetData.specs = newSpecs;
        await tx.asset.update({ where: { id: linkedAssetId }, data: assetData });
        if (prevAsset?.specs && typeof prevAsset.specs === 'object') {
          const diffs = [];
          for (const key of ['cpu', 'ramGb', 'storageGb', 'osName']) {
            const oldVal = prevAsset.specs[key];
            const newVal = newSpecs[key];
            if (oldVal !== undefined && newVal !== undefined && String(oldVal) !== String(newVal)) {
              diffs.push(key + ': ' + oldVal + ' -> ' + newVal);
            }
          }
          if (diffs.length > 0) {
            await recordAudit({ organizationId: req.device.organizationId, actorId: null, action: 'HARDWARE_CHANGED', entityType: 'ASSET', entityId: linkedAssetId, summary: 'Hardware change detected on ' + prevAsset.assetCode + ': ' + diffs.join(', '), changes: { diffs }, ipAddress: ip }, tx);
            await notifyRoles({ organizationId: req.device.organizationId, roles: ['IT', 'ADMIN'], type: 'WARNING', title: 'Hardware Change Detected', message: prevAsset.assetCode + ' (' + (device.hostname || 'Endpoint') + '): ' + diffs.join(', '), link: '/devices', client: tx });
          }
        }
      }
      const rawSoftware = Array.isArray(inv.software) ? inv.software : Array.isArray(inv.installedSoftware) ? inv.installedSoftware : Array.isArray(inv.apps) ? inv.apps : [];
      const seenApps = new Set();
      const normalizedApps = [];
      for (const app of rawSoftware) {
        const appName = clean(typeof app === 'string' ? app : app?.name || app?.DisplayName);
        if (!appName || seenApps.has(appName.toLowerCase())) continue;
        seenApps.add(appName.toLowerCase());
        normalizedApps.push({ name: appName.slice(0, 180), publisher: clean(app?.publisher || app?.Publisher) || null, version: clean(app?.version || app?.DisplayVersion) || null, installDate: clean(app?.installDate || app?.InstallDate) || null });
      }
      for (const app of normalizedApps.slice(0, 300)) {
        await tx.discoveredSoftware.upsert({ where: { deviceId_name: { deviceId: device.id, name: app.name } }, update: { publisher: app.publisher, version: app.version, installDate: app.installDate, lastSeenAt: collectedAt }, create: { organizationId: req.device.organizationId, deviceId: device.id, name: app.name, publisher: app.publisher, version: app.version, installDate: app.installDate, lastSeenAt: collectedAt } });
      }
      if (normalizedApps.length > 0) {
        const rules = await tx.prohibitedSoftware.findMany({ where: { organizationId: req.device.organizationId } });
        const hits = [];
        for (const rule of rules) {
          const pat = rule.namePattern.toLowerCase();
          const matched = normalizedApps.find((a) => a.name.toLowerCase().includes(pat));
          if (matched) hits.push({ pattern: rule.namePattern, app: matched.name, severity: rule.severity });
        }
        if (hits.length > 0) {
          await recordAudit({ organizationId: req.device.organizationId, actorId: null, action: 'PROHIBITED_SOFTWARE_DETECTED', entityType: 'AGENT_DEVICE', entityId: device.id, summary: 'Prohibited software detected on ' + (device.hostname || device.id) + ': ' + hits.map((h) => h.app).join(', '), changes: { hits }, ipAddress: ip }, tx);
          await notifyRoles({ organizationId: req.device.organizationId, roles: ['IT', 'ADMIN'], type: 'WARNING', title: 'Prohibited Software Detected', message: (device.hostname || device.id) + ': ' + hits.map((h) => h.app).join(', '), link: '/devices', client: tx });
        }
      }

      await recordAudit({
        organizationId: req.device.organizationId,
        actorId: null,
        action: 'DEVICE_SNAPSHOT_RECORDED',
        entityType: 'AGENT_DEVICE',
        entityId: device.id,
        summary: `Recorded device snapshot for ${device.hostname || device.id}`,
        changes: { snapshotId: snapshot.id, hash },
        ipAddress: ip,
      }, tx);
      return { snapshot, deduped: false };
    });

    res.status(result.deduped ? 200 : 201).json({ ok: true, deduped: result.deduped, snapshotId: result.snapshot.id });
  } catch (err) { next(err); }
};



const prohibitedSchema = z.object({
  namePattern: z.string().trim().min(2).max(120),
  reason: z.string().trim().max(300).optional().nullable(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('HIGH'),
});

export const listSoftwareInventory = async (req, res, next) => {
  try {
    const [rows, licenses] = await Promise.all([
      prisma.discoveredSoftware.findMany({
        where: { organizationId: req.organizationId },
        include: { device: { select: { id: true, hostname: true } } },
        orderBy: { name: 'asc' },
      }),
      prisma.softwareLicense.findMany({
        where: { organizationId: req.organizationId },
        select: { id: true, name: true, totalSeats: true },
      }),
    ]);

    const byName = new Map();
    for (const r of rows) {
      const key = r.name.toLowerCase();
      if (!byName.has(key)) {
        byName.set(key, {
          name: r.name,
          publisher: r.publisher,
          versions: new Set(),
          devices: [],
        });
      }
      const entry = byName.get(key);
      if (r.version) entry.versions.add(r.version);
      entry.devices.push({ id: r.device.id, hostname: r.device.hostname || r.device.id, version: r.version });
    }

    const items = [...byName.values()].map((entry) => {
      const matchedLicense = licenses.find(
        (l) => entry.name.toLowerCase().includes(l.name.toLowerCase()) || l.name.toLowerCase().includes(entry.name.toLowerCase())
      );
      const installCount = entry.devices.length;
      let licenseStatus = 'UNLICENSED';
      if (matchedLicense) {
        licenseStatus = installCount > matchedLicense.totalSeats ? 'UNDER_LICENSED' : 'COMPLIANT';
      }
      return {
        name: entry.name,
        publisher: entry.publisher,
        versions: [...entry.versions],
        installCount,
        devices: entry.devices,
        matchedLicense: matchedLicense ? { id: matchedLicense.id, name: matchedLicense.name, totalSeats: matchedLicense.totalSeats } : null,
        licenseStatus,
      };
    });

    res.json({ items });
  } catch (err) {
    next(err);
  }
};

export const listProhibitedSoftware = async (req, res, next) => {
  try {
    const [rules, discovered] = await Promise.all([
      prisma.prohibitedSoftware.findMany({
        where: { organizationId: req.organizationId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.discoveredSoftware.findMany({
        where: { organizationId: req.organizationId },
        include: { device: { select: { id: true, hostname: true } } },
      }),
    ]);

    const enriched = rules.map((rule) => {
      const pat = rule.namePattern.toLowerCase();
      const matches = discovered.filter((d) => d.name.toLowerCase().includes(pat));
      return {
        ...rule,
        affectedCount: matches.length,
        affectedDevices: matches.map((m) => ({ deviceId: m.device.id, hostname: m.device.hostname || m.device.id, appName: m.name })),
      };
    });

    res.json({ rules: enriched });
  } catch (err) {
    next(err);
  }
};

export const createProhibitedSoftware = async (req, res, next) => {
  try {
    const data = prohibitedSchema.parse(req.body);
    const rule = await prisma.prohibitedSoftware.create({
      data: {
        organizationId: req.organizationId,
        namePattern: data.namePattern,
        reason: data.reason || null,
        severity: data.severity,
      },
    });
    res.status(201).json({ rule });
  } catch (err) {
    next(err);
  }
};

export const deleteProhibitedSoftware = async (req, res, next) => {
  try {
    await prisma.prohibitedSoftware.deleteMany({
      where: { id: req.params.id, organizationId: req.organizationId },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
};
