import { CONFIG } from 'src/global-config';

import { getMembers } from 'src/sections/maintenance-control/server-data';
import { MembersView } from 'src/sections/maintenance-control/members-view';

// ----------------------------------------------------------------------

export const metadata = { title: `บัญชีสมาชิก | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const members = await getMembers();
  return <MembersView initialMembers={members} />;
}
