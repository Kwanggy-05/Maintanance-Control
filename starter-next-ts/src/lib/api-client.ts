export async function apiFetch<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...init,
    });
  } catch {
    // No answer at all: the browser only says "Failed to fetch". What was sent may have arrived.
    throw new Error(
      (init?.method ?? 'GET') === 'GET'
        ? 'เชื่อมต่อไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
        : 'เชื่อมต่อไม่ได้ ข้อมูลอาจยังไม่ถูกบันทึก กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
    );
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const payload = data as { message?: string; error?: string } | null;
    throw new Error(payload?.message || payload?.error || `Request failed (${res.status})`);
  }

  return data as T;
}

export function jsonInit(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  };
}
