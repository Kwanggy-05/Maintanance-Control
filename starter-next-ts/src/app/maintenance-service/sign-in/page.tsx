import { CONFIG } from 'src/global-config';

import { SignInView } from 'src/sections/maintenance-service/sign-in-view';

// ----------------------------------------------------------------------

export const metadata = { title: `เข้าสู่ระบบช่าง | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <SignInView />;
}
