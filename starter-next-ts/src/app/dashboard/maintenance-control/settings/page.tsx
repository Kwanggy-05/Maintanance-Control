import { CONFIG } from 'src/global-config';

import {
  getAssetsForSettings,
  getAuditLogs,
  getMasterData,
  getPmPlans,
} from 'src/sections/maintenance-control/server-data';
import { SettingsView } from 'src/sections/maintenance-control/settings-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ตั้งค่าระบบ | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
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
