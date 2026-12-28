import assert from 'node:assert/strict';
import test from 'node:test';

import {
  EMPTY_REPAIR_DETAIL_FIELDS,
  missingRepairDetail,
} from '../src/sections/maintenance-control/repair-detail.ts';

const fields = (values: Partial<typeof EMPTY_REPAIR_DETAIL_FIELDS>) => ({
  ...EMPTY_REPAIR_DETAIL_FIELDS,
  ...values,
});

test('an empty step 2 names both missing parts', () => {
  const missing = missingRepairDetail(fields({ inspection: '  ', note: 'x' }));
  assert.equal(missing.detail, true);
  assert.equal(missing.rootCause, true);
  assert.match(missing.message ?? '', /รายละเอียดการซ่อม.*และสาเหตุ/);
});

test('either the inspection or the action is enough for the detail', () => {
  for (const values of [{ inspection: 'a' }, { action: 'b' }]) {
    const missing = missingRepairDetail(fields(values));
    assert.equal(missing.detail, false);
    assert.equal(missing.rootCause, true);
    assert.doesNotMatch(missing.message ?? '', /รายละเอียดการซ่อม/);
  }
});

test('nothing is reported once detail and root cause are filled in', () => {
  assert.equal(missingRepairDetail(fields({ action: 'b', rootCause: 'c' })).message, null);
});
