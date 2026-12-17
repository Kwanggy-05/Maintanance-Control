import { query } from 'src/lib/db';

// ----------------------------------------------------------------------

type BackupMode = 'manual' | 'auto_pull';

export const BACKUP_TABLES = [
  'master_data',
  'assets',
  'pm_plans',
  'tickets',
  'ticket_repair_logs',
  'ticket_status_history',
  'ticket_attachments',
  'spare_parts',
  'stock_movements',
  'material_requests',
  'stock_transfer_docs',
  'stock_transfer_items',
  'stock_transfer_evidence',
  'stock_returns',
  'stock_return_items',
  'audit_logs',
  'report_snapshots',
  'app_settings',
  'notifications',
] as const;

// Never exported: users.password_hash, user_sessions, nas_tokens
const SAFE_USER_COLUMNS = `
  id, employee_code, full_name, nickname, department, position, section_id,
  phone, account_status, online, last_seen_at, is_reporter, is_technician,
  is_supervisor, is_admin, must_change_password, password_changed_at,
  created_at, updated_at
`;

export type BackupResult = {
  runId: string;
  filename: string;
  json: string;
  sizeBytes: number;
  counts: Record<string, number>;
  durationMs: number;
};

function makeFilename() {
  const iso = new Date().toISOString();
  const stamp = iso.replace(/[-:]/g, '').replace('T', '').slice(0, 14);
  return `maintenance-control-backup-${stamp}.json`;
}

export async function createBackup(opts: {
  mode: BackupMode;
  triggeredBy: number | null;
  source: 'manual-download' | 'nas-auto-pull';
}): Promise<BackupResult> {
  const startedAt = Date.now();
  const startedAtIso = new Date(startedAt).toISOString();

  const runRes = await query<{ id: number }>(
    `INSERT INTO backup_runs (mode, status, triggered_by)
     VALUES ($1::backup_mode, 'running', $2)
     RETURNING id`,
    [opts.mode, opts.triggeredBy]
  );
  const runId = resRowId(runRes.rows[0]);

  try {
    const tables: Record<string, unknown[]> = {};
    const counts: Record<string, number> = {};

    const results = await Promise.all([
      query(`SELECT ${SAFE_USER_COLUMNS} FROM users ORDER BY id`),
      ...BACKUP_TABLES.map((table) => query(`SELECT * FROM ${table}`)),
      query<{ image_count: number; image_size_bytes: string }>(
        `SELECT
           ((SELECT COUNT(*) FROM ticket_attachments) +
            (SELECT COUNT(*) FROM stock_transfer_evidence))::int AS image_count,
           (COALESCE((SELECT SUM(size_bytes) FROM ticket_attachments), 0) +
            COALESCE((SELECT SUM(size_bytes) FROM stock_transfer_evidence), 0)) AS image_size_bytes`
      ),
    ]);

    const usersRes = results[0] as { rows: unknown[] };
    tables.users = usersRes.rows;
    counts.users = usersRes.rows.length;

    BACKUP_TABLES.forEach((table, index) => {
      const res = results[index + 1] as { rows: unknown[] };
      tables[table] = res.rows;
      counts[table] = res.rows.length;
    });

    const imageRes = results[results.length - 1] as {
      rows: { image_count: number; image_size_bytes: string }[];
    };
    const imageCount = Number(imageRes.rows[0]?.image_count ?? 0);
    const imageSizeBytes = Number(imageRes.rows[0]?.image_size_bytes ?? 0);

    const filename = makeFilename();
    const payload = {
      metadata: {
        app: 'Maintenance Control',
        schema: 'maintenance_control',
        version: 1,
        mode: opts.mode,
        source: opts.source,
        exportedAt: startedAtIso,
        excluded: ['users.password_hash', 'user_sessions', 'nas_tokens'],
      },
      table_counts: counts,
      tables,
    };
    const json = JSON.stringify(payload, null, 2);
    const sizeBytes = Buffer.byteLength(json, 'utf8');
    const durationMs = Date.now() - startedAt;

    await query(
      `UPDATE backup_runs
       SET status = 'success',
           finished_at = now(),
           duration_ms = $2,
           file_path = $3,
           size_bytes = $4,
           table_counts = $5::jsonb,
           image_count = $6,
           image_size_bytes = $7
       WHERE id = $1`,
      [
        runId,
        durationMs,
        `${opts.source}/${filename}`,
        sizeBytes,
        JSON.stringify(counts),
        imageCount,
        imageSizeBytes,
      ]
    );

    return { runId, filename, json, sizeBytes, counts, durationMs };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    await query(
      `UPDATE backup_runs
       SET status = 'failed', finished_at = now(), duration_ms = $2, error_message = $3
       WHERE id = $1`,
      [runId, durationMs, err instanceof Error ? err.message : String(err)]
    );
    throw err;
  }
}

function resRowId(row: { id: number } | undefined) {
  if (!row) throw new Error('สร้างรายการ backup_runs ไม่สำเร็จ');
  return String(row.id);
}
