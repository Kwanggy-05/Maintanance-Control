import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isOpen,
  inGroup,
  isCritical,
  countByGroup,
  ticketAction,
  EMPTY_FILTERS,
  filterTickets,
  priorityLabel,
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
  assert.equal(parseStatusGroup('all'), 'all');
  for (const bad of [null, '', 'nope', 'toString']) assert.equal(parseStatusGroup(bad), null);
});

test('closed and cancelled tickets are not open', () => {
  assert.equal(tickets.filter(isOpen).length, 8);
  assert.equal(parseStatusGroup('open'), 'open');
  assert.deepEqual(tickets.filter((t) => inGroup(t, 'open')), tickets.filter(isOpen));
});

test('critical follows the backend, except for a ticket closed just now', () => {
  const base = { ...tickets[0], needsAttention: true };
  assert.equal(isCritical(base), true);
  assert.equal(isCritical({ ...base, needsAttention: false }), false);
  assert.equal(isCritical({ ...base, status: 'closed' }), false);
  assert.equal(isCritical({ ...base, status: 'cancelled' }), false);
});

test('a ticket that needs attention is never labelled as normal', () => {
  const base = { ...tickets[0], urgency: 'ปกติ', critical: false, overdue: false };
  assert.equal(priorityLabel(base), 'ปกติ');
  assert.equal(priorityLabel({ ...base, overdue: true }), 'เกินกำหนด');
  assert.equal(priorityLabel({ ...base, overdue: true, urgency: 'เร่งด่วน' }), 'เร่งด่วน');
  assert.equal(priorityLabel({ ...base, urgency: 'วิกฤต' }), 'วิกฤต');
  assert.equal(priorityLabel({ ...base, critical: true }), 'วิกฤต');
});

test('finished tickets offer no action to anyone', () => {
  const by = (status: string) => tickets.find((t) => t.status === status);
  const technician = { canHandle: true, canAssign: false };
  const supervisor = { canHandle: false, canAssign: true };
  assert.equal(ticketAction(by('waiting'), technician), 'รับงาน');
  assert.equal(ticketAction(by('repairing'), technician), 'อัปเดตงาน');
  assert.equal(ticketAction(by('waiting'), supervisor), 'มอบหมาย');
  assert.equal(ticketAction(by('waiting'), { canHandle: false, canAssign: false }), null);
  for (const status of ['closed', 'cancelled']) {
    assert.equal(ticketAction(by(status), { canHandle: true, canAssign: true }), null);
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
    { id: 'b', status: 'repairing', durationHours: 50, needsAttention: true },
    { id: 'c', status: 'waiting', durationHours: 20, needsAttention: true },
    { id: 'd', status: 'closed', durationHours: 99, urgency: 'ปกติ' },
    { id: 'e', status: 'cancelled', durationHours: 99, urgency: 'ปกติ' },
    { id: 'f', status: 'waiting_vendor', durationHours: 30, urgency: 'ปกติ' },
  ] as any[];
  assert.deepEqual(
    prioritizePendingTickets(list).map((t) => t.id),
    ['b', 'c', 'f', 'a']
  );
});
