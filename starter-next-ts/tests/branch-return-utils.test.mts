import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cancelLines,
  docProgress,
  filterReturnDocs,
  hasPendingWork,
  isDraftQtyValid,
  itemRemainingQty,
  primaryReturnAction,
  returnedQtyOf,
  buildReturnItems,
  draftQtyValue,
  returnTypeForAction,
} from '../src/sections/maintenance-control/branch-return-utils.ts';

const item = (overrides: Record<string, unknown> = {}) => ({
  id: 'item-1',
  partId: '11',
  partCode: 'SP-001',
  partName: 'สายไฟ',
  barcode: '',
  qty: 4,
  returnedQty: 2,
  unit: 'เส้น',
  unitCost: 10,
  amount: 40,
  ...overrides,
});

const doc = (overrides: Record<string, unknown> = {}) => ({
  id: 'doc-1',
  docNo: 'BI-261223-0002',
  mode: 'loan',
  sourceBranchName: 'คลังกลาง',
  destBranchName: 'สาขากลาง',
  sourceAddress: '',
  transferAt: '23/12/2569 18:37',
  keyerName: 'Demo User',
  senderName: '',
  receiverName: '',
  note: '',
  status: 'confirmed',
  totalQty: 4,
  totalAmount: 40,
  items: [item()],
  ...overrides,
}) as any;

test('primary action follows document mode', () => {
  assert.equal(primaryReturnAction(doc({ mode: 'loan' })), 'return');
  assert.equal(primaryReturnAction(doc({ mode: 'assembly' })), 'receive');
  assert.equal(primaryReturnAction(doc({ mode: 'branch', items: [item({ returnedQty: 0 })] })), 'cancel');
});

test('returned quantities tolerate missing or invalid values', () => {
  assert.equal(returnedQtyOf(item({ returnedQty: undefined })), 0);
  assert.equal(returnedQtyOf(item({ returnedQty: -3 })), 0);
  assert.equal(returnedQtyOf(item({ returnedQty: 9 })), 4);
  assert.equal(itemRemainingQty(item({ returnedQty: undefined })), 4);
  assert.equal(itemRemainingQty(item({ returnedQty: 2 })), 2);
});

test('pending work is false for fully returned, cancelled, draft and empty docs', () => {
  const full = doc({ docNo: 'BI-FULL', items: [item({ qty: 2, returnedQty: 2 })] });
  const partial = doc({ docNo: 'BI-PARTIAL' });
  const branch = doc({ docNo: 'BI-BRANCH', mode: 'branch', items: [item({ returnedQty: 0 })] });
  const cancelled = doc({ docNo: 'BI-CANCELLED', status: 'cancelled' });
  const draftDoc = doc({ docNo: 'BI-DRAFT', status: 'draft' });
  const empty = doc({ docNo: 'BI-EMPTY', items: [] });

  assert.equal(hasPendingWork(full), false);
  assert.equal(hasPendingWork(partial), true);
  assert.equal(hasPendingWork(branch), true);
  assert.equal(hasPendingWork(cancelled), false);
  assert.equal(hasPendingWork(draftDoc), false);
  assert.equal(hasPendingWork(empty), false);
});

test('search finds documents of every status by document number', () => {
  const confirmed = doc({
    docNo: 'BI-261224-0009',
    items: [item({ qty: 13, returnedQty: 13 })],
  });
  const cancelled = doc({ docNo: 'BI-261224-0008', status: 'cancelled' });
  const draftDoc = doc({ docNo: 'BI-261224-0007', status: 'draft' });

  assert.deepEqual(filterReturnDocs([confirmed, cancelled, draftDoc], 'BI-261224-0009'), [confirmed]);
  assert.deepEqual(filterReturnDocs([confirmed, cancelled, draftDoc], 'bi-261224-0008'), [cancelled]);
  assert.deepEqual(filterReturnDocs([confirmed, cancelled, draftDoc], 'BI-261224-0007'), [draftDoc]);
});

test('search matches document number, branch, type and item text regardless of case', () => {
  const loan = doc({});
  const assembly = doc({
    docNo: 'BI-261224-0005',
    mode: 'assembly',
    destBranchName: 'งานประกอบภายใน',
    items: [item({ partCode: 'SP-0101', partName: 'ชุดสายไฟสำเร็จรูป', returnedQty: 0 })],
  });

  assert.equal(filterReturnDocs([loan, assembly], '  bi-261224-0005 ').length, 1);
  assert.equal(filterReturnDocs([loan, assembly], 'ประกอบ').length, 1);
  assert.equal(filterReturnDocs([loan, assembly], 'สาขากลาง')[0].docNo, 'BI-261223-0002');
  assert.equal(filterReturnDocs([loan, assembly], 'ชุดสายไฟ')[0].docNo, 'BI-261224-0005');
  assert.equal(filterReturnDocs([loan, assembly], '').length, 2);
});

test('progress and cancel lines use remaining quantities', () => {
  const partialLoan = doc({
    items: [
      item({ id: 'a', qty: 4, returnedQty: 2 }),
      item({ id: 'b', partId: '12', qty: 3, returnedQty: 3 }),
      item({ id: 'c', partId: '13', qty: 2, returnedQty: 0 }),
    ],
  });
  assert.deepEqual(docProgress(partialLoan), { total: 9, done: 5, remaining: 4 });
  assert.deepEqual(
    cancelLines(partialLoan).map((line) => [line.item.id, line.qty]),
    [['a', 2], ['c', 2]]
  );

  const branch = doc({
    mode: 'branch',
    items: [item({ id: 'a', qty: 2, returnedQty: 1 }), item({ id: 'b', qty: 4, returnedQty: 0 })],
  });
  assert.deepEqual(
    cancelLines(branch).map((line) => [line.item.id, line.qty]),
    [['a', 2], ['b', 4]]
  );
});

test('draft quantities validate blank, decimal, negative and over-limit input', () => {
  const line = item({ id: 'a', qty: 4, returnedQty: 2 });
  assert.equal(draftQtyValue({}, line), 0);
  assert.equal(draftQtyValue({ a: '' }, line), 0);
  assert.equal(draftQtyValue({ a: '2' }, line), 2);
  assert.equal(draftQtyValue({ a: '-1' }, line), 0);

  assert.equal(isDraftQtyValid({}, line), true);
  assert.equal(isDraftQtyValid({ a: '' }, line), true);
  assert.equal(isDraftQtyValid({ a: '2' }, line), true);
  assert.equal(isDraftQtyValid({ a: '3' }, line), false);
  assert.equal(isDraftQtyValid({ a: '1.5' }, line), false);
  assert.equal(isDraftQtyValid({ a: '-1' }, line), false);
});

test('payload builder sends only entered rows for return and remaining rows for cancel', () => {
  const loan = doc({
    items: [
      item({ id: 'a', partId: '11', qty: 4, returnedQty: 2 }),
      item({ id: 'b', partId: '12', qty: 3, returnedQty: 2 }),
      item({ id: 'c', partId: '13', qty: 2, returnedQty: 2 }),
    ],
  });

  assert.deepEqual(buildReturnItems(loan, 'return', { a: '1', b: '0' }), [
    { partId: 11, qty: 1 },
  ]);
  assert.deepEqual(buildReturnItems(loan, 'cancel', {}), [
    { partId: 11, qty: 2 },
    { partId: 12, qty: 1 },
  ]);
  assert.equal(returnTypeForAction('return'), 'loan_return');
  assert.equal(returnTypeForAction('receive'), 'assembly_receive');
  assert.equal(returnTypeForAction('cancel'), 'cancel');
});
