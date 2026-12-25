import assert from 'node:assert/strict';
import test from 'node:test';

import { MAX_PHOTOS, addPhotosWithinLimit } from '../src/sections/maintenance-control/photo-limit.ts';

const file = (name: string) => new File([new Uint8Array([1])], name, { type: 'image/png' });

test('addPhotosWithinLimit keeps all picked photos up to the limit', () => {
  const result = addPhotosWithinLimit([file('a.png')], [file('b.png'), file('c.png')]);
  assert.equal(MAX_PHOTOS, 4);
  assert.equal(result.exceeded, false);
  assert.deepEqual(
    result.files.map((item) => item.name),
    ['a.png', 'b.png', 'c.png']
  );
});

test('addPhotosWithinLimit stops at 4 photos and reports the overflow', () => {
  const result = addPhotosWithinLimit(
    [file('a.png'), file('b.png')],
    [file('c.png'), file('d.png'), file('e.png')]
  );
  assert.equal(result.exceeded, true);
  assert.equal(result.files.length, 4);
  assert.deepEqual(
    result.files.map((item) => item.name),
    ['a.png', 'b.png', 'c.png', 'd.png']
  );
});

test('addPhotosWithinLimit accepts nothing once the limit is reached', () => {
  const current = [file('a.png'), file('b.png'), file('c.png'), file('d.png')];
  const result = addPhotosWithinLimit(current, [file('e.png')]);
  assert.equal(result.exceeded, true);
  assert.deepEqual(
    result.files.map((item) => item.name),
    ['a.png', 'b.png', 'c.png', 'd.png']
  );
});

test('addPhotosWithinLimit treats a smaller custom limit as a hard cap', () => {
  const result = addPhotosWithinLimit([], [file('a.png'), file('b.png')], 1);
  assert.equal(result.exceeded, true);
  assert.deepEqual(
    result.files.map((item) => item.name),
    ['a.png']
  );
});
