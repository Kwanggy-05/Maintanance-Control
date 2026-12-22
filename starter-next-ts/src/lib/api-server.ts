import type { McUser } from './auth-types';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

// ----------------------------------------------------------------------

function apiBaseUrl() {
  return process.env.API_INTERNAL_URL ?? 'http://localhost:3001';
}

async function requestBackend(path: string, init?: RequestInit) {
  const cookie = (await headers()).get('cookie');
  const requestHeaders = new Headers(init?.headers);
  if (cookie) requestHeaders.set('cookie', cookie);
  return fetch(`${apiBaseUrl()}${path}`, {
    cache: 'no-store',
    ...init,
    headers: requestHeaders,
  });
}

async function parseJson(res: Response) {
  try {
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

export async function apiServerFetch<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const res = await requestBackend(path, init);
  const data = await parseJson(res);

  if (res.status === 401) {
    redirect('/auth/jwt/sign-in');
  }

  if (!res.ok) {
    const payload = data as { message?: string; error?: string } | null;
    throw new Error(payload?.message || payload?.error || `Request failed (${res.status})`);
  }

  return data as T;
}

export async function getCurrentUserServer(): Promise<McUser | null> {
  const res = await requestBackend('/api/auth/me');
  if (res.status === 401) return null;
  const data = (await parseJson(res)) as { user?: McUser } | null;
  if (!res.ok) {
    const payload = data as { message?: string } | null;
    throw new Error(payload?.message || `Request failed (${res.status})`);
  }
  return data?.user ?? null;
}
