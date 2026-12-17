import { CONFIG } from 'src/global-config';

import { getBackupSummary, getNasTokens } from 'src/sections/maintenance-control/server-data';
import { BackupView } from 'src/sections/maintenance-control/backup-view';

// ----------------------------------------------------------------------

export const metadata = { title: `สำรองข้อมูล | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [tokens, summary] = await Promise.all([getNasTokens(), getBackupSummary()]);
  return <BackupView initialTokens={tokens} summary={summary} />;
}
