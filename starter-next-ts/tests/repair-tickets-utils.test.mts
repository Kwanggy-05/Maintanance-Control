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
    waiting: 1, repairing: 3, waiting_parts: 1, waiting_inspect: 3, closed: 1, cancelled: 1,
  });
  assert.equal(tickets.filter((t) => inGroup(t, 'repairing')).length, 3);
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
