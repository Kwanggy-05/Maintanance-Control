import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyDraft,
  readDraft,
  ticketDraftKey,
  unsavedValues,
  writeDraft,
} from '../src/sections/maintenance-control/ticket-draft.ts';

const memory = () => {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};

const opened = { step: 1, team: 'เอ', parts: [] as object[], form: { issue: 'ไฟดับ', zone: '' } };

test('what was typed comes back after leaving, on top of the ticket', () => {
  const storage = memory();
  const key = ticketDraftKey(7, 'MT-1');
  const typed = { ...opened, step: 2, parts: [{ partId: '1', qty: '2' }], form: { issue: 'ไฟดับ', zone: '3' } };
  writeDraft(storage, key, unsavedValues(typed, opened, opened));
  assert.deepEqual(applyDraft(opened, readDraft(storage, key)), typed);
});

test('accounts and tickets do not share drafts', () => {
  const storage = memory();
  writeDraft(storage, ticketDraftKey(7, 'MT-1'), { team: 'x' });
  assert.deepEqual(readDraft(storage, ticketDraftKey(8, 'MT-1')), {});
  assert.deepEqual(readDraft(storage, ticketDraftKey(7, 'MT-2')), {});
});

test('saved values, and values changed by someone else, are not kept as a draft', () => {
  const saved = { ...opened, team: 'เอ, บี' };
  assert.deepEqual(unsavedValues(saved, opened, saved), {});
  assert.deepEqual(unsavedValues(opened, opened, saved), {});
});

test('an empty draft is removed from storage', () => {
  const storage = memory();
  writeDraft(storage, 'k', { team: 'x' });
  writeDraft(storage, 'k', {});
  assert.equal(storage.items.size, 0);
});

test('old, broken or wrongly shaped drafts are ignored', () => {
  const storage = memory();
  writeDraft(storage, 'old', { team: 'x' }, 0);
  assert.deepEqual(readDraft(storage, 'old', 31 * 24 * 60 * 60 * 1000), {});
  storage.setItem('broken', '{');
  assert.deepEqual(readDraft(storage, 'broken'), {});
  assert.deepEqual(applyDraft(opened, { step: '2', parts: 'x', form: 'x', other: 1 }), opened);
});

test('a full or blocked storage does not break the form', () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  const storage = { getItem: blocked, setItem: blocked, removeItem: blocked };
  assert.doesNotThrow(() => writeDraft(storage, 'k', { team: 'x' }));
  assert.deepEqual(readDraft(storage, 'k'), {});
});
