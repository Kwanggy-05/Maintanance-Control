import type {
  AuditLogItem,
  IntelligenceData,
  IntelligenceSummary,
  MachineReliability,
  MasterDataItem,
  SettingsAsset,
  SettingsPmPlan,
} from '../types';

import { query } from '../db';
import { formatDateParts } from '../lib/format';

// ----------------------------------------------------------------------

export const MASTER_GROUP_TO_THAI: Record<string, string> = {
  location: 'สถานที่',
  zone: 'โซน',
  job_category: 'ประเภทงาน',
  issue_topic: 'หัวข้องาน',
  unit: 'หน่วยนับ',
  department: 'แผนก',
  position: 'ตำแหน่ง',
  section: 'ส่วนงาน',
  breakdown_group: 'กลุ่ม Breakdown',
  part_category: 'ประเภทอะไหล่',
};

export const MASTER_GROUP_FROM_THAI: Record<string, string> = {
  สถานที่: 'location',
  โซน: 'zone',
  ประเภทงาน: 'job_category',
  หัวข้องาน: 'issue_topic',
  หน่วยนับ: 'unit',
  แผนก: 'department',
  ตำแหน่ง: 'position',
  ส่วนงาน: 'section',
  'กลุ่ม Breakdown': 'breakdown_group',
  ประเภทอะไหล่: 'part_category',
};

export async function getMasterData(): Promise<MasterDataItem[]> {
  const res = await query<{
    id: number;
    group_code: string;
    code: string;
    name: string;
    parent_code: string | null;
    sort_order: number;
  }>(
    `SELECT m.id, m.group_code, m.code, m.name, p.code AS parent_code, m.sort_order
     FROM master_data m
     LEFT JOIN master_data p ON p.id = m.parent_id
     ORDER BY m.group_code, m.sort_order, m.code`
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    group: (MASTER_GROUP_TO_THAI[row.group_code] ?? row.group_code) as MasterDataItem['group'],
    code: row.code,
    name: row.name,
    parentCode: row.parent_code ?? '-',
    order: row.sort_order,
  }));
}

export async function getAssetsForSettings(): Promise<SettingsAsset[]> {
  const res = await query<{
    id: number;
    asset_code: string;
    name: string;
    model: string | null;
    serial_no: string | null;
    location_name: string | null;
    zone_name: string | null;
    warranty_end_text: string | null;
  }>(
    `SELECT a.id, a.asset_code, a.name, a.model, a.serial_no,
            loc.name AS location_name,
            z.name AS zone_name,
            to_char(a.warranty_end, 'YYYY-MM-DD') AS warranty_end_text
     FROM assets a
     LEFT JOIN master_data loc ON loc.id = a.location_id
     LEFT JOIN master_data z ON z.id = a.zone_id
     ORDER BY a.asset_code`
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    code: row.asset_code,
    name: row.name,
    model: row.model ?? '',
    serial: row.serial_no ?? '',
    location: row.location_name ?? '',
    zone: row.zone_name ?? '',
    warrantyEnd: row.warranty_end_text ?? '',
  }));
}

export async function getPmPlans(): Promise<SettingsPmPlan[]> {
  const res = await query<{
    id: number;
    plan_name: string;
    frequency_days: number;
    next_due_text: string | null;
    checklist: string | null;
    asset_code: string;
    asset_name: string;
  }>(
    `SELECT p.id, p.plan_name, p.frequency_days,
            to_char(p.next_due, 'YYYY-MM-DD') AS next_due_text,
            p.checklist, a.asset_code, a.name AS asset_name
     FROM pm_plans p
     JOIN assets a ON a.id = p.asset_id
     ORDER BY p.id`
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    asset: `${row.asset_code} · ${row.asset_name}`,
    name: row.plan_name,
    frequency: row.frequency_days,
    nextDue: row.next_due_text ?? '',
    checklist: row.checklist ?? '',
  }));
}

export async function getAuditLogs(): Promise<AuditLogItem[]> {
  const res = await query<{
    occurred_at: Date;
    actor_name: string;
    action: string;
    entity_type: string | null;
    entity_id: string | null;
    detail: unknown;
  }>(
    `SELECT occurred_at, actor_name, action, entity_type, entity_id, detail
     FROM audit_logs
     ORDER BY occurred_at DESC`
  );

  return res.rows.map((row) => {
    const { date, time } = formatDateParts(row.occurred_at);
    const data =
      row.entity_type && row.entity_id
        ? `${row.entity_type} #${row.entity_id}`
        : (row.entity_type ?? row.entity_id ?? '-');
    return {
      date,
      time,
      actor: row.actor_name,
      action: row.action,
      data,
      detail: row.detail ? JSON.stringify(row.detail) : '-',
    };
  });
}

export async function getAppSetting<T>(key: string, fallback: T): Promise<T> {
  const res = await query<{ value: T }>(`SELECT value FROM app_settings WHERE key = $1 LIMIT 1`, [key]);
  if (res.rowCount === 0) return fallback;
  return res.rows[0].value ?? fallback;
}

// ----------------------------------------------------------------------
// Maintenance Intelligence (computed from tickets + assets)
// ----------------------------------------------------------------------

export async function getIntelligenceData(): Promise<IntelligenceData> {
  const [machinesRes, summaryRes] = await Promise.all([
    query<{
      id: number;
      asset_code: string;
      name: string;
      location_name: string | null;
      zone_name: string | null;
      breakdowns: number;
      closed: number;
      mttr_hours: string | null;
      mtbf_hours: string | null;
      repeat_count: number;
      pm_frequency: number | null;
      pm_plan_name: string | null;
      pm_note: string | null;
    }>(
      `WITH ticket_base AS (
         SELECT t.id, t.asset_id, t.status, t.duration_hours, t.created_at,
                LAG(t.created_at) OVER (PARTITION BY t.asset_id ORDER BY t.created_at) AS prev_created_at
         FROM tickets t
         WHERE t.asset_id IS NOT NULL
       ),
       ticket_stats AS (
         SELECT asset_id,
                COUNT(*)::int AS breakdowns,
                COUNT(*) FILTER (WHERE status = 'closed')::int AS closed,
                AVG(duration_hours) FILTER (WHERE status = 'closed') AS mttr_hours,
                AVG(EXTRACT(EPOCH FROM (created_at - prev_created_at)) / 3600.0) AS mtbf_hours,
                COUNT(*) FILTER (
                  WHERE prev_created_at IS NOT NULL
                    AND created_at - prev_created_at <= INTERVAL '30 days'
                )::int AS repeat_count
         FROM ticket_base
         GROUP BY asset_id
       )
       SELECT a.id, a.asset_code, a.name,
              loc.name AS location_name, z.name AS zone_name,
              COALESCE(ts.breakdowns, 0)::int AS breakdowns,
              COALESCE(ts.closed, 0)::int AS closed,
              ts.mttr_hours, ts.mtbf_hours,
              COALESCE(ts.repeat_count, 0)::int AS repeat_count,
              pp.frequency_days AS pm_frequency,
              pp.plan_name AS pm_plan_name,
              pp.checklist AS pm_note
       FROM assets a
       LEFT JOIN master_data loc ON loc.id = a.location_id
       LEFT JOIN master_data z ON z.id = a.zone_id
       LEFT JOIN ticket_stats ts ON ts.asset_id = a.id
       LEFT JOIN LATERAL (
         SELECT p.frequency_days, p.plan_name, p.checklist
         FROM pm_plans p
         WHERE p.asset_id = a.id AND p.is_active
         ORDER BY p.next_due NULLS LAST, p.id
         LIMIT 1
       ) pp ON TRUE
       WHERE a.is_active
       ORDER BY a.asset_code`
    ),
    query<{
      breakdowns: number;
      linked_machines: number;
      avg_mttr: string | null;
    }>(
      `SELECT COUNT(*)::int AS breakdowns,
              COUNT(DISTINCT asset_id) FILTER (WHERE asset_id IS NOT NULL)::int AS linked_machines,
              AVG(duration_hours) FILTER (WHERE status = 'closed') AS avg_mttr
       FROM tickets`
    ),
  ]);

  const machines: MachineReliability[] = machinesRes.rows.map((row) => {
    const breakdowns = Number(row.breakdowns);
    const repeatCount = Number(row.repeat_count);
    const planFrequency = row.pm_frequency !== null ? Number(row.pm_frequency) : null;
    const suggestedInterval =
      planFrequency !== null
        ? repeatCount >= 2
          ? Math.min(planFrequency, 14)
          : planFrequency
        : repeatCount > 0
          ? 14
          : 30;
    const locationText = [row.location_name, row.zone_name].filter(Boolean).join(' · ');
    const planNote = row.pm_note?.trim();
    const computedNote =
      repeatCount > 0
        ? `พบ Breakdown ${breakdowns} ครั้ง และเกิดซ้ำ ${repeatCount} ครั้ง ควรเพิ่มความถี่ PM`
        : breakdowns > 0
          ? `พบ Breakdown ${breakdowns} ครั้ง ยังไม่พบรายการซ้ำ`
          : 'ยังไม่มีประวัติ Breakdown';
    const pmNote = planNote
      ? `${computedNote} · แผน: ${row.pm_plan_name ?? 'PM'} — ${planNote}`
      : computedNote;

    return {
      id: row.asset_code,
      name: row.name,
      subtitle: [row.asset_code, locationText].filter(Boolean).join(' · ') || 'ยังไม่ผูกสถานที่',
      breakdowns,
      closed: Number(row.closed),
      mttrHours: row.mttr_hours !== null ? Number(row.mttr_hours) : 0,
      mtbfHours: row.mtbf_hours !== null ? Number(row.mtbf_hours) : null,
      repeatCount,
      pmIntervalDays: suggestedInterval,
      pmNote,
    };
  });

  const summaryRow = summaryRes.rows[0];
  const summary: IntelligenceSummary = {
    breakdowns: Number(summaryRow?.breakdowns ?? 0),
    linkedMachines: Number(summaryRow?.linked_machines ?? 0),
    repeatBreakdowns: machines.filter((m) => m.breakdowns >= 2).length,
    avgMttrHours: summaryRow?.avg_mttr !== null && summaryRow?.avg_mttr !== undefined ? Number(summaryRow.avg_mttr) : 0,
  };

  return { machines, summary };
}
