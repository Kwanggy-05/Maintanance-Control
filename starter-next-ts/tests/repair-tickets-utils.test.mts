import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isOpen,
  inGroup,
  isOverdue,
  isCritical,
  countByGroup,
  EMPTY_FILTERS,
  filterTickets,
  parseStatusGroup,
  hasCancelRequestBy,
  latestCancelRequest,
  prioritizePendingTickets,
} from '../src/sections/maintenance-control/repair-tickets/shared/utils.ts';

const STATUSES = [
  'waiting', 'accepted', 'repairing', 'waiting_parts', 'waiting_vendor',
  'done', 'need_replace', 'waiting_inspect', 'closed', 'cancelled',
];

const tickets = STATUSES.map((status, i) => ({
  id: `MT-2612-0000${i}`,
  issue: status === 'waiting' ? 'ไฟดับ' : 'สายพาน',
  reporterName: 'Somchai',
  section: i % 2 ? 'ส่วนงาน Support ASRS' : 'ส่วนงานซ่อมบำรุงเทคนิค',
  category: 'งานไฟฟ้า',
  durationHours: 72,
  status,
})) as any[];

test('every status is counted in exactly one group', () => {
  assert.deepEqual(countByGroup(tickets), {
    waiting: 1, repairing: 3, waiting_parts: 1, waiting_inspect: 3, pending_cancel: 0, closed: 1, cancelled: 1,
  });
  assert.equal(tickets.filter((t) => inGroup(t, 'repairing')).length, 3);
});

test('a ticket waiting for cancel approval has its own group and stays open', () => {
  const held = { ...tickets[2], status: 'pending_cancel' };
  assert.equal(countByGroup([held]).pending_cancel, 1);
  assert.equal(parseStatusGroup('pending_cancel'), 'pending_cancel');
  assert.equal(inGroup(held, 'pending_cancel'), true);
  assert.equal(isOpen(held), true);
});

test('cancel requests are matched to the user who sent them', () => {
  const ticket = {
    cancelRequests: [
      { id: '1', status: 'rejected', requestedById: '7' },
      { id: '2', status: 'pending', requestedById: '8' },
    ],
  } as any;
  assert.equal(hasCancelRequestBy(ticket, '7'), true);
  assert.equal(hasCancelRequestBy(ticket, '9'), false);
  assert.equal(hasCancelRequestBy(ticket, null), false);
  assert.equal(hasCancelRequestBy({} as any, '7'), false);
  assert.equal(latestCancelRequest(ticket)?.id, '2');
});

test('?status= accepts old status links and ignores junk', () => {
  assert.equal(parseStatusGroup('accepted'), 'repairing');
  assert.equal(parseStatusGroup('closed'), 'closed');
  for (const bad of [null, '', 'nope', 'toString']) assert.equal(parseStatusGroup(bad), 'all');
});

test('closed and cancelled tickets are neither open nor overdue', () => {
  assert.equal(tickets.filter(isOpen).length, 8);
  assert.equal(tickets.filter(isOverdue).length, 8);
});

test('critical means open and either over 48h or marked urgent', () => {
  const base = { ...tickets[0], durationHours: 48, urgency: 'ปกติ' };
  assert.equal(isCritical(base), false);
  assert.equal(isCritical({ ...base, durationHours: 49 }), true);
  assert.equal(isCritical({ ...base, critical: true }), true);
  for (const urgency of ['เร่งด่วน', 'วิกฤต']) {
    assert.equal(isCritical({ ...base, urgency }), true);
    assert.equal(isCritical({ ...base, urgency, status: 'closed' }), false);
    assert.equal(isCritical({ ...base, urgency, status: 'cancelled' }), false);
  }
});

test('search and section filters combine', () => {
  const section = 'ส่วนงานซ่อมบำรุงเทคนิค';
  assert.equal(filterTickets(tickets, EMPTY_FILTERS).length, 10);
  assert.equal(filterTickets(tickets, { ...EMPTY_FILTERS, search: ' SOMCHAI ', section }).length, 5);
  assert.equal(filterTickets(tickets, { ...EMPTY_FILTERS, search: 'ไฟดับ' }).length, 1);
});

test('pending tickets are prioritized: critical first, then longest waiting', () => {
  const list = [
    { id: 'a', status: 'accepted', durationHours: 10, urgency: 'ปกติ' },
    { id: 'b', status: 'repairing', durationHours: 50, urgency: 'ปกติ' },
    { id: 'c', status: 'waiting', durationHours: 20, urgency: 'เร่งด่วน' },
    { id: 'd', status: 'closed', durationHours: 99, urgency: 'ปกติ' },
    { id: 'e', status: 'cancelled', durationHours: 99, urgency: 'ปกติ' },
    { id: 'f', status: 'waiting_vendor', durationHours: 30, urgency: 'ปกติ' },
  ] as any[];
  assert.deepEqual(
    prioritizePendingTickets(list).map((t) => t.id),
    ['b', 'c', 'f', 'a']
  );
});
