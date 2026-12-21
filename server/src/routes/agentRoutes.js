import { Router } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import { authenticateDevice } from '../middlewares/deviceAuthMiddleware.js';
import {
  createEnrollmentToken,
  downloadEnrollmentExe,
  downloadEnrollmentMsi,
  listEnrollmentTokens,
  listAgentDevices,
  getAgentDevice,
  revokeAgentDevice,
  linkDeviceAsset,
  unlinkDeviceAsset,
  enrollDevice,
  heartbeat,
  ingestSnapshot,
  listSoftwareInventory,
  listProhibitedSoftware,
  createProhibitedSoftware,
  deleteProhibitedSoftware,
} from '../controllers/agentController.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const agentScriptPath = path.resolve(__dirname, '../../../agent/asset-agent.ps1');

export const agentAdminRouter = Router();
agentAdminRouter.use(protect);
agentAdminRouter.post('/enrollments', requirePermission(PERMISSIONS.DEVICE_MANAGE), createEnrollmentToken);
agentAdminRouter.post('/enrollments/msi', requirePermission(PERMISSIONS.DEVICE_MANAGE), downloadEnrollmentMsi);
agentAdminRouter.post('/enrollments/exe', requirePermission(PERMISSIONS.DEVICE_MANAGE), downloadEnrollmentExe);
agentAdminRouter.get('/enrollments', requirePermission(PERMISSIONS.DEVICE_READ), listEnrollmentTokens);
agentAdminRouter.get('/devices', requirePermission(PERMISSIONS.DEVICE_READ), listAgentDevices);
agentAdminRouter.get('/devices/:id', requirePermission(PERMISSIONS.DEVICE_READ), getAgentDevice);
agentAdminRouter.post('/devices/:id/revoke', requirePermission(PERMISSIONS.DEVICE_MANAGE), revokeAgentDevice);
agentAdminRouter.post('/devices/:id/link', requirePermission(PERMISSIONS.DEVICE_MANAGE), linkDeviceAsset);
agentAdminRouter.post('/devices/:id/unlink', requirePermission(PERMISSIONS.DEVICE_MANAGE), unlinkDeviceAsset);
agentAdminRouter.get('/devices/software/inventory', requirePermission(PERMISSIONS.DEVICE_READ), listSoftwareInventory);
agentAdminRouter.get('/devices/software/prohibited', requirePermission(PERMISSIONS.DEVICE_READ), listProhibitedSoftware);
agentAdminRouter.post('/devices/software/prohibited', requirePermission(PERMISSIONS.DEVICE_MANAGE), createProhibitedSoftware);
agentAdminRouter.delete('/devices/software/prohibited/:id', requirePermission(PERMISSIONS.DEVICE_MANAGE), deleteProhibitedSoftware);

export const agentDeviceRouter = Router();
agentDeviceRouter.get('/download/agent.ps1', (_req, res) => {
  res.download(agentScriptPath, 'asset-agent.ps1');
});
agentDeviceRouter.post('/enroll', enrollDevice);
agentDeviceRouter.post('/heartbeat', authenticateDevice, heartbeat);
agentDeviceRouter.post('/snapshot', authenticateDevice, ingestSnapshot);

