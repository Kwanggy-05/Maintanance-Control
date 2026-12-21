import { NextResponse } from 'next/server';

import { checkDatabaseConnection } from 'src/lib/db';

// ----------------------------------------------------------------------

export const dynamic = 'force-dynamic';

export async function GET() {
  const connected = await checkDatabaseConnection();
  return NextResponse.json({ connected });
}
