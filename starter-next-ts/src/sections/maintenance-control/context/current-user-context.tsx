'use client';

import type { McUser } from 'src/lib/auth-types';

import { useContext, createContext } from 'react';

import { McPresenceHeartbeat } from 'src/sections/maintenance-control/components/presence-heartbeat';

// ----------------------------------------------------------------------

const McCurrentUserContext = createContext<McUser | null>(null);

export function McCurrentUserProvider({
  initialUser,
  children,
}: {
  initialUser: McUser | null;
  children: React.ReactNode;
}) {
  return (
    <McCurrentUserContext.Provider value={initialUser}>
      {initialUser ? <McPresenceHeartbeat /> : null}
      {children}
    </McCurrentUserContext.Provider>
  );
}

export function useMcCurrentUser() {
  return useContext(McCurrentUserContext);
}

export function mcRoleLabel(user: McUser | null) {
  if (!user) return 'ยังไม่ได้เข้าสู่ระบบ';
  const labels: string[] = [];
  if (user.roles.reporter) labels.push('ผู้แจ้งซ่อม');
  if (user.roles.technician) labels.push('ช่างผู้ซ่อม');
  if (user.roles.supervisor) labels.push('Supervisor');
  if (user.roles.admin) labels.push('Admin');
  return `สิทธิ์: ${labels.length ? labels.join(' + ') : 'ไม่มีสิทธิ์'}`;
}
