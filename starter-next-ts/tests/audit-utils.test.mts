import assert from 'node:assert/strict';
import test from 'node:test';

import {
  auditGroupOf,
  auditGroupsIn,
  auditActionLabel,
} from '../src/sections/maintenance-control/audit-utils.ts';

test('audit actions are grouped by their whole prefix', () => {
  assert.equal(auditGroupOf('stock.receive'), 'สต๊อกและอะไหล่');
  assert.equal(auditGroupOf('stock_transfer.create'), 'เบิกจ่ายและคืน');
  assert.equal(auditGroupOf('something.new'), 'อื่น ๆ');
});

test('auditGroupsIn lists each used group once, in a fixed order', () => {
  assert.deepEqual(auditGroupsIn(['x.y', 'user.create', 'ticket.edit', 'account.login']), [
    'ใบงานซ่อม',
    'สมาชิก',
    'อื่น ๆ',
  ]);
});

test('an unknown audit action keeps its code', () => {
  assert.equal(auditActionLabel('ticket.assign'), 'มอบหมายช่าง');
  assert.equal(auditActionLabel('something.new'), 'something.new');
});
