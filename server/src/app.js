import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';

dotenv.config();

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5174',
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/uploads', express.static('uploads'));

import authRoutes from './routes/authRoutes.js';
import assetRoutes from './routes/assetRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import maintenanceRoutes from './routes/maintenanceRoutes.js';
import userRoutes from './routes/userRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import repairRoutes from './routes/repairRoutes.js';
import returnRoutes from './routes/returnRoutes.js';
import transferRoutes from './routes/transferRoutes.js';
import disposalRoutes from './routes/disposalRoutes.js';
import procurementRoutes from './routes/procurementRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import { publicAssetView } from './controllers/publicController.js';

app.get('/api/health', (req, res) =>
  res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() })
);
app.get('/asset-view/:code', publicAssetView);

app.use('/api/auth', authRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/users', userRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/repairs', repairRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/transfers', transferRoutes);
app.use('/api/disposals', disposalRoutes);
app.use('/api/procurements', procurementRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/notifications', notificationRoutes);

import { errorHandler, notFound } from './middlewares/errorMiddleware.js';

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
