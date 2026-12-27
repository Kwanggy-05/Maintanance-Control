import { CONFIG } from 'src/global-config';

import { BackupView } from 'src/sections/maintenance-control/backup-view';
import {
  getNasTokens,
  getBackupSummary,
  requireAdminPage,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `สำรองข้อมูล | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requireAdminPage();
  const [tokens, summary] = await Promise.all([getNasTokens(), getBackupSummary()]);
  return <BackupView initialTokens={tokens} summary={summary} />;
}
