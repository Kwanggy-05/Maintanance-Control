import type { NotificationItem } from '../types';

import { query } from '../db';
import { formatBuddhistMinutes } from '../lib/format';

// ----------------------------------------------------------------------

export async function getNotificationsForUser(userId: number): Promise<NotificationItem[]> {
  const res = await query<{
    id: number;
    title: string;
    message: string | null;
    type: string | null;
    ref_type: string | null;
    ref_id: number | null;
    read_at: Date | null;
    created_at: Date;
  }>(
    `SELECT id, title, message, type, ref_type, ref_id, read_at, created_at
     FROM notifications
     WHERE user_id = $1 OR user_id IS NULL
     ORDER BY created_at DESC
     LIMIT 30`,
    [userId]
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    title: row.title,
    message: row.message ?? '',
    type: row.type ?? 'info',
    refType: row.ref_type,
    refId: row.ref_id !== null ? String(row.ref_id) : null,
    read: row.read_at !== null,
    createdAt: formatBuddhistMinutes(row.created_at) ?? '',
  }));
}
