import { Elysia } from 'elysia';

import { authPlugin } from '../auth';
import { getMembers, getMemberSections } from '../services/members';

// ----------------------------------------------------------------------

export const memberRoutes = new Elysia()
  .use(authPlugin)
  .get('/api/members', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getMembers();
  })
  .get('/api/members/sections', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getMemberSections();
  });
