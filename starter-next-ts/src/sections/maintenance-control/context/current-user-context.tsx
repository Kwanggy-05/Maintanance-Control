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


