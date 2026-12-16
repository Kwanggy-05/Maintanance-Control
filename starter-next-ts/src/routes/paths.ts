// ----------------------------------------------------------------------

const ROOTS = {
  AUTH: '/auth',
  DASHBOARD: '/dashboard',
};

// ----------------------------------------------------------------------

export const paths = {
  faqs: '/faqs',
  minimalStore: 'https://mui.com/store/items/minimal-dashboard/',
  // MAINTENANCE SERVICE
  maintenanceService: {
    root: '/maintenance-service',
    tracking: '/maintenance-service/tracking',
    signIn: '/maintenance-service/sign-in',
    signUp: '/maintenance-service/sign-up',
    control: {
      root: '/maintenance-service/control',
      accept: '/maintenance-service/control/accept',
      overview: '/maintenance-service/control/overview',
      closed: '/maintenance-service/control/closed',
      realtimeReport: '/maintenance-service/control/realtime-report',
      history: '/maintenance-service/control/history',
      tvRealtime: '/maintenance-service/control/tv-realtime',
      materialRequest: '/maintenance-service/control/material-request',
      intelligence: '/maintenance-service/control/intelligence',
      branchIssue: '/maintenance-service/control/branch-issue',
      spareParts: '/maintenance-service/control/spare-parts',
      members: '/maintenance-service/control/members',
      settings: '/maintenance-service/control/settings',
      backup: '/maintenance-service/control/backup',
    },
  },
  // AUTH
  auth: {
    amplify: {
      signIn: `${ROOTS.AUTH}/amplify/sign-in`,
      verify: `${ROOTS.AUTH}/amplify/verify`,
      signUp: `${ROOTS.AUTH}/amplify/sign-up`,
      updatePassword: `${ROOTS.AUTH}/amplify/update-password`,
      resetPassword: `${ROOTS.AUTH}/amplify/reset-password`,
    },
    jwt: {
      signIn: `${ROOTS.AUTH}/jwt/sign-in`,
      signUp: `${ROOTS.AUTH}/jwt/sign-up`,
    },
    firebase: {
      signIn: `${ROOTS.AUTH}/firebase/sign-in`,
      verify: `${ROOTS.AUTH}/firebase/verify`,
      signUp: `${ROOTS.AUTH}/firebase/sign-up`,
      resetPassword: `${ROOTS.AUTH}/firebase/reset-password`,
    },
    auth0: {
      signIn: `${ROOTS.AUTH}/auth0/sign-in`,
    },
    supabase: {
      signIn: `${ROOTS.AUTH}/supabase/sign-in`,
      verify: `${ROOTS.AUTH}/supabase/verify`,
      signUp: `${ROOTS.AUTH}/supabase/sign-up`,
      updatePassword: `${ROOTS.AUTH}/supabase/update-password`,
      resetPassword: `${ROOTS.AUTH}/supabase/reset-password`,
    },
  },
  // DASHBOARD
  dashboard: {
    root: ROOTS.DASHBOARD,
    two: `${ROOTS.DASHBOARD}/two`,
    three: `${ROOTS.DASHBOARD}/three`,
    group: {
      root: `${ROOTS.DASHBOARD}/group`,
      five: `${ROOTS.DASHBOARD}/group/five`,
      six: `${ROOTS.DASHBOARD}/group/six`,
    },
  },
};
