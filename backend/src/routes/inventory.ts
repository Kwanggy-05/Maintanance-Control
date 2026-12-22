import type { StockReportFilters } from '../types';

import { Elysia } from 'elysia';

import { authPlugin } from '../auth';
import {
  getBranchIssueInitialData,
  getSpareParts,
  getStockMovements,
  getStockReport,
} from '../services/inventory';

// ----------------------------------------------------------------------

export const inventoryRoutes = new Elysia()
  .use(authPlugin)
  .get('/api/spare-parts', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getSpareParts();
  })
  .get('/api/stock-movements', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getStockMovements();
  })
  .get('/api/branch-issue', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getBranchIssueInitialData();
  })
  .post('/api/reports/stock', async ({ body, set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'กรุณาเข้าสู่ระบบ' };
    }
    try {
      return await getStockReport((body ?? {}) as StockReportFilters);
    } catch (err) {
      set.status = 500;
      return { message: err instanceof Error ? err.message : 'โหลดรายงานสต็อกไม่สำเร็จ' };
    }
  });
