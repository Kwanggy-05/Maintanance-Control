import test from 'node:test';
import assert from 'node:assert/strict';

import { searchParts, findPartByCode } from '../src/sections/maintenance-control/part-search.ts';

const parts = [
  { code: 'SP-1', name: 'ตะปู', barcode: '' },
  { code: 'SP-10', name: 'หลอดไฟ LED', barcode: '885900' },
];

test('a scanned code only matches a whole barcode or code', () => {
  assert.equal(findPartByCode(parts, ' 885900 ')?.code, 'SP-10');
  assert.equal(findPartByCode(parts, 'sp-1')?.code, 'SP-1');
  assert.equal(findPartByCode(parts, '8859'), undefined);
  assert.equal(findPartByCode(parts, 'LED'), undefined);
});

test('an empty scan does not match a part without a barcode', () => {
  assert.equal(findPartByCode(parts, '  '), undefined);
});

test('typing finds parts by part of the name, code or barcode', () => {
  assert.deepEqual(searchParts(parts, 'led').map((p) => p.code), ['SP-10']);
  assert.deepEqual(searchParts(parts, '8859').map((p) => p.code), ['SP-10']);
  assert.deepEqual(searchParts(parts, 'sp-1').map((p) => p.code), ['SP-1', 'SP-10']);
  assert.equal(searchParts(parts, '').length, 2);
});
