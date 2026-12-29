import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isAdmin,
  mcPageRoles,
  canIssueBranch,
  canAssignTickets,
  visibleMcMenu,
  canAccessMcPath,
  canHandleTickets,
  canEditManpower,
  hasFullAccess,
  mcUserRoleLabel,
  canViewCancelRequests,
  canRequestTicketCancel,
  canCancelTicketDirectly,
  canCreateMaterialRequests,
  canApproveMaterialRequests,
  canApproveCancelRequests,
} from '../src/sections/maintenance-control/permissions.ts';

const reporter = { roles: { reporter: true, technician: false, supervisor: false, admin: false } };
const technician = { roles: { reporter: false, technician: true, supervisor: false, admin: false } };
const supervisor = { roles: { reporter: false, technician: false, supervisor: true, admin: false } };
const admin = { roles: { reporter: false, technician: false, supervisor: false, admin: true } };
const reporterTechnician = {
  roles: { reporter: true, technician: true, supervisor: false, admin: false },
};
const reporterSupervisor = {
  roles: { reporter: true, technician: false, supervisor: true, admin: false },
};
const supervisorTechnician = {
  roles: { reporter: false, technician: true, supervisor: true, admin: false },
};

const TRACKING_PATHS = [
  '/dashboard/maintenance-control',
  '/dashboard/maintenance-control/tracking',
];
const OFFICE_PATHS = [
  '/dashboard/maintenance-control/tracking/overview',
  '/dashboard/maintenance-control/material-request',
  '/dashboard/maintenance-control/report',
  '/dashboard/maintenance-control/report/realtime-report',
  '/dashboard/maintenance-control/report/tv-realtime',
  '/dashboard/maintenance-control/report/intelligence',
];
const TECHNICIAN_ADMIN_PATHS = [
  '/dashboard/maintenance-control/report/history',
  '/dashboard/maintenance-control/branch-issue',
];
const ADMIN_PATHS = [
  '/dashboard/maintenance-control/tracking/cancel-requests',
  '/dashboard/maintenance-control/spare-parts',
  '/dashboard/maintenance-control/members',
  '/dashboard/maintenance-control/settings',
  '/dashboard/maintenance-control/backup',
];

test('admin can do everything', () => {
  assert.equal(isAdmin(admin as any), true);
  assert.equal(hasFullAccess(admin as any), true);
  assert.equal(canApproveMaterialRequests(admin as any), true);
  assert.equal(canCreateMaterialRequests(admin as any), true);
  assert.equal(canIssueBranch(admin as any), true);
  assert.equal(canAssignTickets(admin as any), true);
  assert.equal(canHandleTickets(admin as any), true);
  assert.equal(canCancelTicketDirectly(admin as any), true);
  assert.equal(canRequestTicketCancel(admin as any), false);
  assert.equal(canViewCancelRequests(admin as any), true);
  assert.equal(canApproveCancelRequests(admin as any), true);
  for (const path of [
    '#new-ticket',
    ...TRACKING_PATHS,
    ...OFFICE_PATHS,
    ...TECHNICIAN_ADMIN_PATHS,
    ...ADMIN_PATHS,
  ]) {
    assert.equal(canAccessMcPath(admin as any, path), true, path);
  }
});

test('reporter only creates tickets and views the tracking queue', () => {
  assert.equal(isAdmin(reporter as any), false);
  assert.equal(hasFullAccess(reporter as any), false);
  assert.equal(canApproveMaterialRequests(reporter as any), false);
  assert.equal(canCreateMaterialRequests(reporter as any), false);
  assert.equal(canIssueBranch(reporter as any), false);
  assert.equal(canAssignTickets(reporter as any), false);
  assert.equal(canHandleTickets(reporter as any), false);
  assert.equal(canCancelTicketDirectly(reporter as any), false);
  assert.equal(canRequestTicketCancel(reporter as any), false);
  assert.equal(canAccessMcPath(reporter as any, '#new-ticket'), true);
  for (const path of TRACKING_PATHS) {
    assert.equal(canAccessMcPath(reporter as any, path), true, path);
  }
  for (const path of [...OFFICE_PATHS, ...TECHNICIAN_ADMIN_PATHS, ...ADMIN_PATHS]) {
    assert.equal(canAccessMcPath(reporter as any, path), false, path);
  }
});

test('technician accepts/repairs jobs, requests parts and issues branch parts', () => {
  assert.equal(isAdmin(technician as any), false);
  assert.equal(hasFullAccess(technician as any), false);
  assert.equal(canApproveMaterialRequests(technician as any), false);
  assert.equal(canCreateMaterialRequests(technician as any), true);
  assert.equal(canIssueBranch(technician as any), true);
  assert.equal(canAssignTickets(technician as any), false);
  assert.equal(canHandleTickets(technician as any), true);
  assert.equal(canCancelTicketDirectly(technician as any), false);
  assert.equal(canRequestTicketCancel(technician as any), true);
  assert.equal(canViewCancelRequests(technician as any), false);
  assert.equal(canApproveCancelRequests(technician as any), false);
  assert.equal(canAccessMcPath(technician as any, '#new-ticket'), true);
  for (const path of [...TRACKING_PATHS, ...OFFICE_PATHS, ...TECHNICIAN_ADMIN_PATHS]) {
    assert.equal(canAccessMcPath(technician as any, path), true, path);
  }
  for (const path of ADMIN_PATHS) {
    assert.equal(canAccessMcPath(technician as any, path), false, path);
  }
});

test('supervisor only assigns jobs and approves material requests', () => {
  assert.equal(isAdmin(supervisor as any), false);
  assert.equal(hasFullAccess(supervisor as any), false);
  assert.equal(canApproveMaterialRequests(supervisor as any), true);
  assert.equal(canCreateMaterialRequests(supervisor as any), false);
  assert.equal(canIssueBranch(supervisor as any), false);
  assert.equal(canAssignTickets(supervisor as any), true);
  assert.equal(canHandleTickets(supervisor as any), false);
  assert.equal(canCancelTicketDirectly(supervisor as any), false);
  assert.equal(canRequestTicketCancel(supervisor as any), false);
  assert.equal(canViewCancelRequests(supervisor as any), false);
  assert.equal(canApproveCancelRequests(supervisor as any), false);
  assert.equal(canAccessMcPath(supervisor as any, '#new-ticket'), true);
  for (const path of [...TRACKING_PATHS, ...OFFICE_PATHS]) {
    assert.equal(canAccessMcPath(supervisor as any, path), true, path);
  }
  assert.equal(
    canAccessMcPath(supervisor as any, '/dashboard/maintenance-control/report/history'),
    false
  );
  assert.equal(
    canAccessMcPath(supervisor as any, '/dashboard/maintenance-control/branch-issue'),
    false
  );
  for (const path of ADMIN_PATHS) {
    assert.equal(canAccessMcPath(supervisor as any, path), false, path);
  }
});

test('multi-role accounts follow the highest role', () => {
  // Reporter + technician behaves like a technician.
  assert.equal(canHandleTickets(reporterTechnician as any), true);
  assert.equal(canIssueBranch(reporterTechnician as any), true);
  assert.equal(hasFullAccess(reporterTechnician as any), false);

  // Reporter + supervisor behaves like a supervisor.
  assert.equal(canApproveMaterialRequests(reporterSupervisor as any), true);
  assert.equal(canAssignTickets(reporterSupervisor as any), true);
  assert.equal(canHandleTickets(reporterSupervisor as any), false);
  assert.equal(hasFullAccess(reporterSupervisor as any), false);

  // Supervisor + technician still follows the supervisor restrictions.
  assert.equal(canAssignTickets(supervisorTechnician as any), true);
  assert.equal(canHandleTickets(supervisorTechnician as any), false);
  assert.equal(canIssueBranch(supervisorTechnician as any), false);
  assert.equal(canAccessMcPath(supervisorTechnician as any, '/dashboard/maintenance-control/report/history'), false);
  assert.equal(canCreateMaterialRequests(supervisorTechnician as any), false);
});

test('page roles list the accounts allowed on each page', () => {
  assert.deepEqual(mcPageRoles('/dashboard/maintenance-control'), [
    'reporter',
    'technician',
    'supervisor',
    'admin',
  ]);
  for (const path of TRACKING_PATHS) {
    assert.deepEqual(mcPageRoles(path), ['reporter', 'technician', 'supervisor', 'admin'], path);
  }
  for (const path of OFFICE_PATHS) {
    assert.deepEqual(mcPageRoles(path), ['technician', 'supervisor', 'admin'], path);
  }
  for (const path of TECHNICIAN_ADMIN_PATHS) {
    assert.deepEqual(mcPageRoles(path), ['technician', 'admin'], path);
  }
  for (const path of ADMIN_PATHS) {
    assert.deepEqual(mcPageRoles(path), ['admin'], path);
  }
});

test('user role label lists every role the user has', () => {
  assert.equal(mcUserRoleLabel(reporter as any), 'สิทธิ์: ผู้แจ้งซ่อม');
  assert.equal(mcUserRoleLabel(technician as any), 'สิทธิ์: ช่างผู้ซ่อม');
  assert.equal(mcUserRoleLabel(reporterTechnician as any), 'สิทธิ์: ผู้แจ้งซ่อม + ช่างผู้ซ่อม');
  assert.equal(mcUserRoleLabel(supervisor as any), 'สิทธิ์: Supervisor');
  assert.equal(mcUserRoleLabel(reporterSupervisor as any), 'สิทธิ์: ผู้แจ้งซ่อม + Supervisor');
  assert.equal(mcUserRoleLabel(admin as any), 'สิทธิ์: Admin');
  assert.equal(
    mcUserRoleLabel({ roles: { reporter: true, technician: true, supervisor: true, admin: true } } as any),
    'สิทธิ์: ผู้แจ้งซ่อม + ช่างผู้ซ่อม + Supervisor + Admin'
  );
  assert.equal(mcUserRoleLabel(null), 'สิทธิ์: -');
});

test('missing user has no access', () => {
  assert.equal(hasFullAccess(null), false);
  assert.equal(isAdmin(null), false);
  assert.equal(canApproveMaterialRequests(null), false);
  assert.equal(canCreateMaterialRequests(null), false);
  assert.equal(canIssueBranch(null), false);
  assert.equal(canAssignTickets(null), false);
  assert.equal(canHandleTickets(null), false);
  assert.equal(canAccessMcPath(null, '/dashboard/maintenance-control'), false);
});

test('a menu group keeps the pages the user may open, and a single page replaces its group', () => {
  const root = '/dashboard/maintenance-control';
  const stock = {
    icon: 'box',
    title: 'stock',
    path: `${root}/spare-parts`,
    children: [
      { title: 'parts', path: `${root}/spare-parts` },
      { title: 'issue', path: `${root}/branch-issue` },
    ],
  };
  const settings = {
    icon: 'gear',
    title: 'settings',
    path: `${root}/settings`,
    children: [
      { title: 'system', path: `${root}/settings` },
      { title: 'members', path: `${root}/members` },
    ],
  };
  const report = {
    icon: 'file',
    title: 'report',
    path: `${root}/report/history`,
    children: [
      { title: 'history', path: `${root}/report/history` },
      { title: 'realtime', path: `${root}/report/realtime-report` },
      { title: 'tv', path: `${root}/report/tv-realtime` },
    ],
  };

  // A technician may open only branch issue in this group; it keeps the group's icon.
  assert.deepEqual(visibleMcMenu(technician as any, [stock, settings]), [
    { icon: 'box', title: 'issue', path: `${root}/branch-issue`, children: undefined },
  ]);
  // A supervisor may not open history, so the group links to its next page.
  assert.deepEqual(visibleMcMenu(supervisor as any, [report]), [
    { ...report, path: `${root}/report/realtime-report`, children: report.children.slice(1) },
  ]);
  assert.deepEqual(visibleMcMenu(supervisor as any, [stock, settings]), []);
  assert.deepEqual(visibleMcMenu(admin as any, [stock, settings]), [stock, settings]);
});

test('only supervisors and admins may change the headcount, as in the backend', () => {
  assert.deepEqual(
    [reporter, technician, supervisor, admin].map(canEditManpower),
    [false, false, true, true]
  );
});
