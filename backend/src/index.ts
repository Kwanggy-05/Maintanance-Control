import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { Elysia } from 'elysia';
import { staticPlugin } from '@elysiajs/static';

import { env } from './env';
import { authPlugin } from './auth';
import { authRoutes } from './routes/auth';
import { backupRoutes } from './routes/backup';
import { healthRoutes } from './routes/health';
import { inventoryRoutes } from './routes/inventory';
import { materialRoutes } from './routes/materials';
import { memberRoutes } from './routes/members';
import { notificationRoutes } from './routes/notifications';
import { settingsRoutes } from './routes/settings';
import { ticketRoutes } from './routes/tickets';

const uploadsDir = path.join(process.cwd(), 'uploads');
mkdirSync(uploadsDir, { recursive: true });

export const app = new Elysia()
  .use(staticPlugin({ assets: uploadsDir, prefix: '/uploads' }))
  .use(authPlugin)
  .use(healthRoutes)
  .use(authRoutes)
  .use(backupRoutes)
  .use(ticketRoutes)
  .use(memberRoutes)
  .use(materialRoutes)
  .use(inventoryRoutes)
  .use(settingsRoutes)
  .use(notificationRoutes);

if (import.meta.main) {
  app.listen(env.PORT);
  console.log(`Backend listening on http://localhost:${env.PORT}`);
}
