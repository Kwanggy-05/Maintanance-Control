import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clampDraftPartQtyOnBlur,
  parseDraftPartQty,
} from '../src/sections/maintenance-control/draft-part-qty.ts';

test('parseDraftPartQty rejects empty, zero, decimal and negative input', () => {
  assert.equal(parseDraftPartQty(''), null);
  assert.equal(parseDraftPartQty('   '), null);
  assert.equal(parseDraftPartQty('0'), null);
  assert.equal(parseDraftPartQty('1.5'), null);
  assert.equal(parseDraftPartQty('-2'), null);
  assert.equal(parseDraftPartQty('abc'), null);
});

test('parseDraftPartQty accepts whole positive quantities without clamping', () => {
  assert.equal(parseDraftPartQty('1'), 1);
  assert.equal(parseDraftPartQty('12'), 12);
  assert.equal(parseDraftPartQty(' 3 '), 3);
});

test('clampDraftPartQtyOnBlur restores empty input and caps at available stock', () => {
  assert.equal(clampDraftPartQtyOnBlur('', 10), '1');
  assert.equal(clampDraftPartQtyOnBlur('1.5', 10), '1');
  assert.equal(clampDraftPartQtyOnBlur('0', 10), '1');
  assert.equal(clampDraftPartQtyOnBlur('2', 10), '2');
  assert.equal(clampDraftPartQtyOnBlur('99', 10), '10');
});
