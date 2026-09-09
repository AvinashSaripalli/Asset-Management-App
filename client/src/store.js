import { configureStore } from '@reduxjs/toolkit';
import authReducer from './features/auth/authSlice';
import assetReducer from './features/assets/assetSlice';
import categoryReducer from './features/categories/categorySlice';
import locationReducer from './features/locations/locationSlice';
import dashboardReducer from './features/dashboard/dashboardSlice';
import maintenanceReducer from './features/maintenance/maintenanceSlice';
import auditReducer from './features/audit/auditSlice';
import requestReducer from './features/requests/requestSlice';
import notificationReducer from './features/notifications/notificationSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    assets: assetReducer,
    categories: categoryReducer,
    locations: locationReducer,
    dashboard: dashboardReducer,
    maintenance: maintenanceReducer,
    audit: auditReducer,
    requests: requestReducer,
    notifications: notificationReducer,
  },
});
