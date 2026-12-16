import { CONFIG } from 'src/global-config';

import { MembersView } from 'src/sections/maintenance-control/members-view';

// ----------------------------------------------------------------------

export const metadata = { title: `บัญชีสมาชิก | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <MembersView />;
}
