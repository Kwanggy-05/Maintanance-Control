import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DURATION_STEP_LABELS,
  durationStepValue,
  formatDurationSeconds,
} from '../src/sections/maintenance-control/ticket-duration.ts';

test('formats durations in hours and minutes only', () => {
  assert.equal(formatDurationSeconds(0), '0 น.');
  assert.equal(formatDurationSeconds(45), '0 น.');
  assert.equal(formatDurationSeconds(60), '1 น.');
  assert.equal(formatDurationSeconds(90), '1 น.');
  assert.equal(formatDurationSeconds(3599), '59 น.');
  assert.equal(formatDurationSeconds(3600), '1 ชม.');
  assert.equal(formatDurationSeconds(3660), '1 ชม. 1 น.');
  assert.equal(formatDurationSeconds(86399), '23 ชม. 59 น.');
  assert.equal(formatDurationSeconds(86400), '24 ชม.');
  assert.equal(formatDurationSeconds(90000), '25 ชม.');
  assert.equal(formatDurationSeconds(-5), '0 น.');
});

test('step values show duration, instant closing or a dash', () => {
  assert.equal(durationStepValue({ key: 'waiting', seconds: 125, state: 'active' }), '2 น.');
  assert.equal(durationStepValue({ key: 'closed', seconds: 0, state: 'done' }), 'ทันที');
  assert.equal(durationStepValue({ key: 'closed', seconds: 0, state: 'pending' }), '—');
});

test('the four steps have their Thai labels in order', () => {
  assert.deepEqual(Object.values(DURATION_STEP_LABELS), [
    'รอรับงาน',
    'ดำเนินการซ่อม',
    'รอตรวจรับ',
    'ปิดงาน',
  ]);
});
