import assert from 'node:assert/strict';
import test from 'node:test';

import { apiFetch } from '../src/lib/api-client.ts';

type FetchCall = { url: string; init: RequestInit | undefined };

function withFetch(
  handler: (call: FetchCall) => Response | Promise<Response>,
  run: (calls: FetchCall[]) => Promise<void>
) {
  const original = globalThis.fetch;
  const calls: FetchCall[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const call = { url: String(input), init };
    calls.push(call);
    return handler(call);
  }) as typeof fetch;
  return run(calls).finally(() => {
    globalThis.fetch = original;
  });
}

test('apiFetch resolves HTTP 200 ActionResult failures without throwing', async () => {
  await withFetch(
    () =>
      new Response(JSON.stringify({ ok: false, error: 'กรุณาเข้าสู่ระบบ' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    async () => {
      const result = await apiFetch('/api/members/1/role', { method: 'PATCH' });
      assert.deepEqual(result, { ok: false, error: 'กรุณาเข้าสู่ระบบ' });
    }
  );
});

test('apiFetch rejects non-2xx responses with the server message', async () => {
  await withFetch(
    () =>
      new Response(JSON.stringify({ message: 'Unauthenticated' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    async () => {
      await assert.rejects(() => apiFetch('/api/tickets'), /Unauthenticated/);
    }
  );
});

test('apiFetch falls back to the error field for non-2xx responses', async () => {
  await withFetch(
    () => new Response(JSON.stringify({ error: 'bad input' }), { status: 400 }),
    async () => {
      await assert.rejects(() => apiFetch('/api/x'), /bad input/);
    }
  );
});

test('apiFetch sends FormData without forcing a Content-Type header', async () => {
  await withFetch(
    () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    async (calls) => {
      const form = new FormData();
      form.append('name', 'test');
      await apiFetch('/api/spare-parts', { method: 'POST', body: form });
      assert.equal(calls.length, 1);
      assert.equal(calls[0].init?.credentials, 'same-origin');
      assert.equal(new Headers(calls[0].init?.headers).get('content-type'), null);
    }
  );
});

test('apiFetch says in Thai that there is no connection', async () => {
  await withFetch(
    () => {
      throw new TypeError('Failed to fetch');
    },
    async () => {
      await assert.rejects(() => apiFetch('/api/spare-parts'), /^Error: เชื่อมต่อไม่ได้ กรุณา/);
      await assert.rejects(
        () => apiFetch('/api/tickets/1', { method: 'PATCH' }),
        /ข้อมูลอาจยังไม่ถูกบันทึก/
      );
    }
  );
});
