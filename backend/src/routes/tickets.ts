import { Elysia } from 'elysia';

import { authPlugin } from '../auth';
import { getTickets } from '../services/tickets';

// ----------------------------------------------------------------------

export const ticketRoutes = new Elysia()
  .use(authPlugin)
  .get('/api/tickets', async ({ set, user }) => {
    if (!user) {
      set.status = 401;
      return { message: 'Unauthenticated' };
    }
    return getTickets();
  });
