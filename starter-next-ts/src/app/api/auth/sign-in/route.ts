import type { NextRequest } from 'next/server';

import { NextResponse } from 'next/server';

import { query } from 'src/lib/db';
import { createSession, SESSION_COOKIE, verifyPassword, SESSION_TTL_SECONDS } from 'src/lib/auth';

// ----------------------------------------------------------------------

type UserRow = {
  id: number;
  employee_code: string;
  full_name: string;
  nickname: string | null;
  department: string | null;
  position: string | null;
  section_id: number | null;
  section_name: string | null;
  phone: string | null;
  password_hash: string;
  account_status: 'active' | 'suspended';
  must_change_password: boolean;
  is_reporter: boolean;
  is_technician: boolean;
  is_supervisor: boolean;
  is_admin: boolean;
};

export async function POST(request: NextRequest) {
  let body: { employeeCode?: string; email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const employeeCode = String(body.employeeCode ?? body.email ?? '').trim();
  const password = String(body.password ?? '');
  if (!employeeCode || !password) {
    return NextResponse.json({ message: 'กรุณากรอกรหัสพนักงานและรหัสผ่าน' }, { status: 400 });
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    null;
  const userAgent = request.headers.get('user-agent');

  const res = await query<UserRow>(
    `SELECT u.id, u.employee_code, u.full_name, u.nickname, u.department, u.position,
            u.section_id, s.name AS section_name, u.phone, u.password_hash, u.account_status,
            u.must_change_password, u.is_reporter, u.is_technician, u.is_supervisor, u.is_admin
     FROM users u
     LEFT JOIN master_data s ON s.id = u.section_id
     WHERE u.employee_code = $1
     LIMIT 1`,
    [employeeCode]
  );

  const row = res.rows[0];
  const invalidPassword = !row || !verifyPassword(password, row.password_hash);

  if (invalidPassword) {
    await query(
      `INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, detail, ip_address, user_agent)
       VALUES ($1, 'account.login_failed', 'user', $2, $3::jsonb, $4, $5)`,
      [
        row?.full_name ?? employeeCode,
        row ? String(row.id) : null,
        JSON.stringify({ employeeCode }),
        ip,
        userAgent,
      ]
    );
    return NextResponse.json({ message: 'รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง' }, { status: 401 });
  }

  if (row.password_hash.startsWith('!')) {
    return NextResponse.json(
      { message: 'บัญชีนี้ยังไม่ได้ตั้งรหัสผ่าน กรุณาให้ผู้ดูแลระบบรีเซ็ตรหัสผ่าน' },
      { status: 403 }
    );
  }

  if (row.account_status !== 'active') {
    return NextResponse.json({ message: 'บัญชีนี้ถูกระงับการใช้งาน' }, { status: 403 });
  }

  const { token, expiresAt } = await createSession(row.id, { ip, userAgent });

  await query(
    `UPDATE users SET online = TRUE, last_seen_at = now(), updated_at = now() WHERE id = $1`,
    [row.id]
  );
  await query(
    `INSERT INTO audit_logs (actor_id, actor_name, action, entity_type, entity_id, detail, ip_address, user_agent)
     VALUES ($1, $2, 'account.login', 'user', $3, $4::jsonb, $5, $6)`,
    [row.id, row.full_name, String(row.id), JSON.stringify({ employeeCode }), ip, userAgent]
  );

  const response = NextResponse.json({
    ok: true,
    user: {
      id: Number(row.id),
      employeeCode: row.employee_code,
      fullName: row.full_name,
      name: row.full_name,
      nickname: row.nickname,
      department: row.department,
      position: row.position,
      sectionId: row.section_id !== null ? Number(row.section_id) : null,
      sectionName: row.section_name,
      phone: row.phone,
      mustChangePassword: row.must_change_password,
      roles: {
        reporter: row.is_reporter,
        technician: row.is_technician,
        supervisor: row.is_supervisor,
        admin: row.is_admin,
      },
    },
  });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
    expires: expiresAt,
  });
  return response;
}
