import type { NextRequest } from 'next/server';

import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

import { getCurrentUser } from 'src/lib/auth';

import { createBackup } from 'src/sections/maintenance-control/backup-service';

// ----------------------------------------------------------------------

export async function GET(_request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
  }
  if (!user.roles.admin) {
    return NextResponse.json({ message: 'ไม่มีสิทธิ์สำรองข้อมูล' }, { status: 403 });
  }

  try {
    const backup = await createBackup({
      mode: 'manual',
      triggeredBy: user.id,
      source: 'manual-download',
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
      { message: err instanceof Error ? err.message : 'สำรองข้อมูลไม่สำเร็จ' },
      { status: 500 }
    );
  }
}
