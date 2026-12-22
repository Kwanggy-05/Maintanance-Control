import { Elysia } from 'elysia';

import { authPlugin } from '../auth';
import { getMaterialRequests } from '../services/materials';

// ----------------------------------------------------------------------

export const materialRoutes = new Elysia()
  .use(authPlugin)
  .get('/api/material-requests', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getMaterialRequests();
  });
