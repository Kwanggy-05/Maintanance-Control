import { CONFIG } from 'src/global-config';

import { BackupView } from 'src/sections/maintenance-control/backup-view';
import { getNasTokens, getBackupSummary } from 'src/sections/maintenance-control/server-data';

// ----------------------------------------------------------------------

export const metadata = { title: `สำรองข้อมูล | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [tokens, summary] = await Promise.all([getNasTokens(), getBackupSummary()]);
  return <BackupView initialTokens={tokens} summary={summary} />;
}
