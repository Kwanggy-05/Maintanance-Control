import assert from 'node:assert/strict';
import test from 'node:test';

import { notificationHref } from '../src/sections/maintenance-control/notifications-utils.ts';

test('ticket notifications link to the tracking page with ticket id', () => {
  assert.equal(
    notificationHref({ refType: 'ticket', refId: '17' }),
    '/dashboard/maintenance-control/tracking?ticket=17'
  );
  assert.equal(
    notificationHref({ refType: 'ticket', refId: 'a b/c' }),
    '/dashboard/maintenance-control/tracking?ticket=a%20b%2Fc'
  );
});

test('stock notifications link to the branch-issue report with the document id', () => {
  assert.equal(
    notificationHref({ refType: 'stock_transfer', refId: '42' }),
    '/dashboard/maintenance-control/branch-issue?doc=42'
  );
  assert.equal(
    notificationHref({ refType: 'stock_return', refId: 'a b' }),
    '/dashboard/maintenance-control/branch-issue?doc=a%20b'
  );
});

test('non-ticket or missing refs produce no link', () => {
  assert.equal(notificationHref({ refType: null, refId: null }), null);
  assert.equal(notificationHref({ refType: 'other', refId: '5' }), null);
  assert.equal(notificationHref({ refType: 'ticket', refId: null }), null);
  assert.equal(notificationHref({ refType: 'ticket', refId: '' }), null);
});

test('parts request notifications open the request page, not the ticket', () => {
  assert.equal(
    notificationHref({ type: 'material_request', refType: 'ticket', refId: '17' }),
    '/dashboard/maintenance-control/material-request'
  );
  assert.equal(
    notificationHref({ type: 'ticket_cancel_request', refType: 'ticket', refId: '17' }),
    '/dashboard/maintenance-control/tracking?ticket=17'
  );
});
