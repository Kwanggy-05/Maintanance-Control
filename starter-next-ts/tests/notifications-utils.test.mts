import assert from 'node:assert/strict';
import test from 'node:test';

import { notificationHref } from '../src/sections/maintenance-control/notifications-utils.ts';

test('ticket notifications link to the tracking page with ticket id', () => {
  assert.equal(
    notificationHref({ refType: 'ticket', refId: '17' }),
    '/dashboard/maintenance-control?tab=tracking&ticket=17'
  );
  assert.equal(
    notificationHref({ refType: 'ticket', refId: 'a b/c' }),
    '/dashboard/maintenance-control?tab=tracking&ticket=a%20b%2Fc'
  );
});

test('non-ticket or missing refs produce no link', () => {
  assert.equal(notificationHref({ refType: null, refId: null }), null);
  assert.equal(notificationHref({ refType: 'other', refId: '5' }), null);
  assert.equal(notificationHref({ refType: 'ticket', refId: null }), null);
  assert.equal(notificationHref({ refType: 'ticket', refId: '' }), null);
});
