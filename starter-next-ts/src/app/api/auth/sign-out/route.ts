import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { query } from 'src/lib/db';
import { getCurrentUser, SESSION_COOKIE, revokeSessionByToken } from 'src/lib/auth';

// ----------------------------------------------------------------------

export async function POST(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const current = await getCurrentUser();

  if (token) {
    const userId = await revokeSessionByToken(token);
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
  }

  if (current) {
    await query(
      `INSERT INTO audit_logs (actor_id, actor_name, action, entity_type, entity_id, detail, ip_address, user_agent)
       VALUES ($1, $2, 'account.logout', 'user', $3, NULL, $4, $5)`,
      [
        current.id,
        current.fullName,
        String(current.id),
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
        request.headers.get('user-agent'),
      ]
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
