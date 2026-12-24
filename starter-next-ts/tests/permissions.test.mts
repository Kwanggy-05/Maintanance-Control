import assert from 'node:assert/strict';
import test from 'node:test';

import {
  hasFullAccess,
  mcPageRoles,
  canHandleTickets,
  canAccessMcPath,
  mcPageRoleLabel,
  canApproveMaterialRequests,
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

const PAGE_PATHS = [
  '/dashboard/maintenance-control/report/realtime-report',
  '/dashboard/maintenance-control/report/history',
  '/dashboard/maintenance-control/report/tv-realtime',
  '/dashboard/maintenance-control/material-request',
  '/dashboard/maintenance-control/report/intelligence',
  '/dashboard/maintenance-control/branch-issue',
  '/dashboard/maintenance-control/spare-parts',
  '/dashboard/maintenance-control/members',
  '/dashboard/maintenance-control/settings',
  '/dashboard/maintenance-control/backup',
];

const TRACKING_PATHS = [
  '/dashboard/maintenance-control',
  '/dashboard/maintenance-control/tracking',
  '/dashboard/maintenance-control/tracking/overview',
];

test('supervisor and admin have full access and can approve material requests', () => {
  for (const user of [supervisor, admin]) {
    assert.equal(hasFullAccess(user as any), true);
    assert.equal(canApproveMaterialRequests(user as any), true);
    assert.equal(canHandleTickets(user as any), true);
    for (const path of PAGE_PATHS) {
      assert.equal(canAccessMcPath(user as any, path), true, path);
    }
  }
});

test('reporter only sees new ticket and tracking', () => {
  assert.equal(hasFullAccess(reporter as any), false);
  assert.equal(canApproveMaterialRequests(reporter as any), false);
  assert.equal(canHandleTickets(reporter as any), false);
  assert.equal(canAccessMcPath(reporter as any, '#new-ticket'), true);
  for (const path of TRACKING_PATHS) {
    assert.equal(canAccessMcPath(reporter as any, path), true, path);
  }
  for (const path of PAGE_PATHS) {
    assert.equal(canAccessMcPath(reporter as any, path), false, path);
  }
});

test('technician sees the same pages as reporter but can update tickets', () => {
  assert.equal(hasFullAccess(technician as any), false);
  assert.equal(canApproveMaterialRequests(technician as any), false);
  assert.equal(canHandleTickets(technician as any), true);
  assert.equal(canAccessMcPath(technician as any, '#new-ticket'), true);
  for (const path of TRACKING_PATHS) {
    assert.equal(canAccessMcPath(technician as any, path), true, path);
  }
  assert.equal(
    canAccessMcPath(technician as any, '/dashboard/maintenance-control/material-request'),
    true
  );
  for (const path of PAGE_PATHS.filter((p) => !p.endsWith('/material-request'))) {
    assert.equal(canAccessMcPath(technician as any, path), false, path);
  }
});

test('higher role wins for users with multiple roles', () => {
  assert.equal(canHandleTickets(reporterTechnician as any), true);
  assert.equal(hasFullAccess(reporterTechnician as any), false);
  assert.equal(hasFullAccess(reporterSupervisor as any), true);
  assert.equal(canApproveMaterialRequests(reporterSupervisor as any), true);
  assert.equal(
    canAccessMcPath(reporterSupervisor as any, '/dashboard/maintenance-control/settings'),
    true
  );
});

test('page permission label lists roles allowed on each page', () => {
  assert.deepEqual(mcPageRoles('/dashboard/maintenance-control'), [
    'reporter',
    'technician',
    'supervisor',
    'admin',
  ]);
  assert.equal(
    mcPageRoleLabel('/dashboard/maintenance-control'),
    'สิทธิ์: ผู้แจ้งซ่อม + ช่างผู้ซ่อม + Supervisor + Admin'
  );
  for (const path of TRACKING_PATHS) {
    assert.deepEqual(
      mcPageRoles(path),
      ['reporter', 'technician', 'supervisor', 'admin'],
      path
    );
  }
  assert.deepEqual(mcPageRoles('/dashboard/maintenance-control/material-request'), [
    'technician',
    'supervisor',
    'admin',
  ]);
  assert.equal(
    mcPageRoleLabel('/dashboard/maintenance-control/material-request'),
    'สิทธิ์: ช่างผู้ซ่อม + Supervisor + Admin'
  );
  for (const path of PAGE_PATHS.filter((p) => !p.endsWith('/material-request'))) {
    assert.deepEqual(mcPageRoles(path), ['supervisor', 'admin'], path);
  }
  assert.equal(
    mcPageRoleLabel('/dashboard/maintenance-control/settings'),
    'สิทธิ์: Supervisor + Admin'
  );
});

test('missing user has no access', () => {
  assert.equal(hasFullAccess(null), false);
  assert.equal(canApproveMaterialRequests(null), false);
  assert.equal(canHandleTickets(null), false);
  assert.equal(canAccessMcPath(null, '/dashboard/maintenance-control'), false);
});
