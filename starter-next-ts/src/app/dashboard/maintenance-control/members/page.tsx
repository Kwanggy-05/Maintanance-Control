import { CONFIG } from 'src/global-config';

import { MembersView } from 'src/sections/maintenance-control/members-view';
import {
  getMembers,
  getMemberSections,
  requireFullAccessPage,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `บัญชีสมาชิก | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requireFullAccessPage();
  const [members, sections] = await Promise.all([getMembers(), getMemberSections()]);
  return <MembersView initialMembers={members} sections={sections} />;
}
