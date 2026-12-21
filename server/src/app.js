import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import { allowedOrigins } from './config/env.js';
import { basePrisma } from './config/db.js';
import { securityHeaders, requestId, requireTrustedProxy } from './middlewares/security.js';
import { apiLimiter, authLimiter } from './middlewares/rateLimit.js';
import { csrfProtect } from './middlewares/csrf.js';
import authRoutes from './routes/authRoutes.js';
import assetRoutes from './routes/assetRoutes.js';
import floorAuditRoutes from './routes/floorAuditRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import metaRoutes from './routes/metaRoutes.js';
import approvalRoutes from './routes/approvalRoutes.js';
import approvalPolicyRoutes from './routes/approvalPolicyRoutes.js';
import workOrderRoutes from './routes/workOrderRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import qrRoutes from './routes/qrRoutes.js';
import scanRoutes from './routes/scanRoutes.js';
import submitRequestRoutes from './routes/submitRequestRoutes.js';
import governanceRoutes from './routes/governanceRoutes.js';
import selfServiceRoutes from './routes/selfServiceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import { agentAdminRouter, agentDeviceRouter } from './routes/agentRoutes.js';
import { errorHandler } from './middlewares/errorMiddleware.js';

const app = express();

app.set('trust proxy', requireTrustedProxy());
app.disable('x-powered-by');

app.use(requestId);
app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const error = new Error('Origin not allowed by CORS');
      error.statusCode = 403;
      return callback(error);
    },
    credentials: true,
  })
);
app.use((req, res, next) => {
  const limit = req.originalUrl.startsWith('/api/agent/snapshot') ? '10mb' : '1mb';
  return express.json({ limit })(req, res, next);
});
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime() });
});

app.get('/api/ready', async (_req, res) => {
  try {
    await basePrisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'unavailable', timestamp: new Date().toISOString() });
  }
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use(csrfProtect);

app.use('/api/auth', authRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/floor-audits', floorAuditRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/approval-policies', approvalPolicyRoutes);
app.use('/api/work-orders', workOrderRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/scan', scanRoutes);
app.use('/api/submit-request', submitRequestRoutes);
app.use('/api/governance', governanceRoutes);
app.use('/api/self-service', selfServiceRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/agent-admin', agentAdminRouter);
app.use('/api/agent', agentDeviceRouter);
app.use('/api', metaRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use(errorHandler);

export default app;
