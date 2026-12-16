import type { ReactNode } from 'react';

import { ControlShell } from 'src/sections/maintenance-service/control-shell';

// ----------------------------------------------------------------------

export default function Layout({ children }: { children: ReactNode }) {
  return <ControlShell>{children}</ControlShell>;
}
