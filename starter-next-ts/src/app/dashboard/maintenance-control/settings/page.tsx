import { CONFIG } from 'src/global-config';

import { SettingsView } from 'src/sections/maintenance-control/settings-view';
import {
  getPmPlans,
  getAuditLogs,
  getMasterData,
  getAssetsForSettings,
  requireFullAccessPage,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `ตั้งค่าระบบ | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requireFullAccessPage();
  const [masterData, assets, pmPlans, auditLogs] = await Promise.all([
    getMasterData(),
    getAssetsForSettings(),
    getPmPlans(),
    getAuditLogs(),
  ]);
  return (
    <SettingsView
      initialMasterData={masterData}
      initialAssets={assets}
      initialPmPlans={pmPlans}
      auditLogs={auditLogs}
    />
  );
}
