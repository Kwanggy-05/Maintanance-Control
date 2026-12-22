import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { Elysia } from 'elysia';
import { staticPlugin } from '@elysiajs/static';

import { env } from './env';
import { authPlugin } from './auth';
import { authRoutes } from './routes/auth';
import { backupRoutes } from './routes/backup';
import { healthRoutes } from './routes/health';

const uploadsDir = path.join(process.cwd(), 'uploads');
mkdirSync(uploadsDir, { recursive: true });

export const app = new Elysia()
  .use(staticPlugin({ assets: uploadsDir, prefix: '/uploads' }))
  .use(authPlugin)
  .use(healthRoutes)
  .use(authRoutes)
  .use(backupRoutes);

if (import.meta.main) {
  app.listen(env.PORT);
  console.log(`Backend listening on http://localhost:${env.PORT}`);
}
