import { Elysia } from 'elysia';

import { authPlugin } from '../auth';
import {
  getAppSetting,
  getAssetsForSettings,
  getAuditLogs,
  getIntelligenceData,
  getMasterData,
  getPmPlans,
} from '../services/settings';

// ----------------------------------------------------------------------

export const settingsRoutes = new Elysia()
  .use(authPlugin)
  .get('/api/master-data', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getMasterData();
  })
  .get('/api/assets', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getAssetsForSettings();
  })
  .get('/api/pm-plans', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getPmPlans();
  })
  .get('/api/audit-logs', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getAuditLogs();
  })
  .get('/api/intelligence', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getIntelligenceData();
  })
  .get('/api/settings/app', async ({ query, set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'กรุณาเข้าสู่ระบบ' };
    }
    const key = typeof query.key === 'string' ? query.key : '';
    if (!key) {
      set.status = 400;
      return { message: 'key ไม่ถูกต้อง' };
    }
    let fallback: unknown = null;
    if (typeof query.fallback === 'string' && query.fallback.length > 0) {
      try {
        fallback = JSON.parse(query.fallback);
      } catch {
        set.status = 400;
        return { message: 'fallback ไม่ถูกต้อง' };
      }
    }
    return getAppSetting(key, fallback);
  });
