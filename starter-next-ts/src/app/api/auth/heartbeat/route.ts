import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { query } from 'src/lib/db';
import { SESSION_COOKIE, hashSessionToken } from 'src/lib/auth';

// ----------------------------------------------------------------------

export async function POST() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const res = await query<{ user_id: number }>(
    `UPDATE user_sessions s
     SET last_active_at = now()
     FROM users u
     WHERE s.session_token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > now()
       AND u.id = s.user_id
       AND u.account_status = 'active'
     RETURNING s.user_id`,
    [hashSessionToken(token)]
  );
  const userId = res.rows[0]?.user_id;
  if (!userId) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  await query(
    `UPDATE users
     SET online = TRUE, last_seen_at = now(), updated_at = now()
     WHERE id = $1`,
    [userId]
  );

  return NextResponse.json({ ok: true });
}
