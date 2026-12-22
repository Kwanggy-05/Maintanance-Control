import type { MemberAccount, MemberSectionOption } from '../types';

import { query } from '../db';
import { formatBuddhistFull } from '../lib/format';

// ----------------------------------------------------------------------

export async function getMemberSections(): Promise<MemberSectionOption[]> {
  const res = await query<{ id: number; code: string; name: string }>(
    `SELECT id, code, name FROM master_data
     WHERE group_code = 'section' AND is_active
     ORDER BY sort_order, code`
  );
  return res.rows.map((row) => ({ id: String(row.id), code: row.code, name: row.name }));
}

export async function getMembers(): Promise<MemberAccount[]> {
  const res = await query<{
    id: number;
    employee_code: string;
    full_name: string;
    nickname: string | null;
    department: string | null;
    position: string | null;
    section_name: string | null;
    phone: string | null;
    account_status: 'active' | 'suspended';
    online: boolean;
    last_seen_at: Date | null;
    is_reporter: boolean;
    is_technician: boolean;
    is_supervisor: boolean;
    is_admin: boolean;
  }>(
    `SELECT u.id, u.employee_code, u.full_name, u.nickname, u.department, u.position,
            s.name AS section_name, u.phone, u.account_status,
            EXISTS (
              SELECT 1 FROM user_sessions us
              WHERE us.user_id = u.id
                AND us.revoked_at IS NULL
                AND us.expires_at > now()
                AND us.last_active_at > now() - interval '2 minutes'
            ) AS online,
            GREATEST(
              u.last_seen_at,
              (SELECT MAX(us.last_active_at) FROM user_sessions us WHERE us.user_id = u.id)
            ) AS last_seen_at,
            u.is_reporter, u.is_technician, u.is_supervisor, u.is_admin
     FROM users u
     LEFT JOIN master_data s ON s.id = u.section_id
     ORDER BY u.employee_code`
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    employeeCode: row.employee_code,
    fullName: row.full_name,
    nickname: row.nickname ?? '',
    department: row.department ?? '',
    position: row.position ?? '',
    section: row.section_name ?? '',
    phone: row.phone ?? '',
    online: row.online,
    lastSeen: formatBuddhistFull(row.last_seen_at) ?? '-',
    accountStatus: row.account_status === 'active' ? 'ใช้งาน' : 'ระงับชั่วคราว',
    roles: {
      reporter: row.is_reporter,
      technician: row.is_technician,
      supervisor: row.is_supervisor,
      admin: row.is_admin,
    },
  }));
}
