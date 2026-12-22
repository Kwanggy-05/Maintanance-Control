import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { query } from 'src/lib/db';
import { SESSION_COOKIE, hashSessionToken } from 'src/lib/auth';

// ----------------------------------------------------------------------

export async function POST() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ ok: true });
  }

  const res = await query<{ user_id: number }>(
    `UPDATE user_sessions
     SET last_active_at = now() - interval '10 minutes'
     WHERE session_token_hash = $1 AND revoked_at IS NULL
     RETURNING user_id`,
    [hashSessionToken(token)]
  );
  const userId = res.rows[0]?.user_id;
  if (userId) {
    await query(
      `UPDATE users u
       SET online = EXISTS (
             SELECT 1 FROM user_sessions s
             WHERE s.user_id = u.id
               AND s.revoked_at IS NULL
               AND s.expires_at > now()
               AND s.last_active_at > now() - interval '2 minutes'
           ),
           last_seen_at = now(),
           updated_at = now()
       WHERE u.id = $1`,
      [userId]
    );
  }

  return NextResponse.json({ ok: true });
}
