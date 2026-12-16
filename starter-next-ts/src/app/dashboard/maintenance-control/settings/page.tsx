import { CONFIG } from 'src/global-config';

import { SettingsView } from 'src/sections/maintenance-control/settings-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ตั้งค่าระบบ | Maintenance Control - ${CONFIG.appName}` };

export default function Page() {
  return <SettingsView />;
}
