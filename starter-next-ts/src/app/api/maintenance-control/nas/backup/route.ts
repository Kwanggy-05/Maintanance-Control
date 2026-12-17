import type { NextRequest } from 'next/server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

import { query } from 'src/lib/db';

import { createBackup } from 'src/sections/maintenance-control/backup-service';

// ----------------------------------------------------------------------

function extractToken(request: NextRequest) {
  const auth = request.headers.get('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return request.headers.get('x-nas-token')?.trim() || null;
}

export async function GET(request: NextRequest) {
  const token = extractToken(request);
  if (!token) {
    return NextResponse.json({ message: 'Missing NAS token' }, { status: 401 });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const tokenRes = await query<{
    id: number;
    status: 'active' | 'revoked';
    name: string;
  }>(
    `SELECT id, status::text AS status, name
     FROM nas_tokens
     WHERE token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );

  const row = tokenRes.rows[0];
  if (!row || row.status !== 'active') {
    return NextResponse.json({ message: 'Invalid or revoked NAS token' }, { status: 401 });
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    null;

  await query(
    `UPDATE nas_tokens
     SET last_used_at = now(), last_used_ip = $2
     WHERE id = $1`,
    [row.id, ip]
  );

  try {
    const backup = await createBackup({
      mode: 'auto_pull',
      triggeredBy: null,
      source: 'nas-auto-pull',
    });
    revalidatePath('/dashboard/maintenance-control/backup');

    return new NextResponse(backup.json, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${backup.filename}"`,
        'Cache-Control': 'no-store',
        'X-Backup-Run-Id': backup.runId,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Backup failed' },
      { status: 500 }
    );
  }
}
