import type {
  NasTokenItem,
  RepairTicket,
  MemberAccount,
  SparePartItem,
  StockMovement,
  MasterDataItem,
  MachineReliability,
  MaterialRequestItem,
} from './mock-data';

import { query } from 'src/lib/db';

import { ALL_BRANCHES } from './branches';
import { BACKUP_TABLES } from './backup-service';

// ----------------------------------------------------------------------
// Types used by settings page
// ----------------------------------------------------------------------

export type SettingsAsset = {
  id: string;
  code: string;
  name: string;
  model: string;
  serial: string;
  location: string;
  zone: string;
  warrantyEnd: string;
};

export type SettingsPmPlan = {
  id: string;
  asset: string;
  name: string;
  frequency: number;
  nextDue: string;
  checklist: string;
};

export type AuditLogItem = {
  date: string;
  time: string;
  actor: string;
  action: string;
  data: string;
  detail: string;
};

// ----------------------------------------------------------------------
// Formatters / enum maps
// ----------------------------------------------------------------------

function dateParts(value: Date | string | null | undefined) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    day: map.day,
    month: map.month,
    year: Number(map.year) + 543,
    hour: map.hour,
    minute: map.minute,
    second: map.second,
  };
}

export function formatBuddhistFull(value: Date | string | null | undefined) {
  const p = dateParts(value);
  if (!p) return null;
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
}

export function formatBuddhistShort(value: Date | string | null | undefined) {
  const p = dateParts(value);
  if (!p) return null;
  return `${Number(p.day)}/${Number(p.month)}/${String(p.year).slice(-2)} ${p.hour}:${p.minute}`;
}

export function formatBuddhistMinutes(value: Date | string | null | undefined) {
  const p = dateParts(value);
  if (!p) return null;
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

function formatDateParts(value: Date | string | null | undefined) {
  const p = dateParts(value);
  if (!p) return { date: '-', time: '-' };
  return { date: `${p.day}/${p.month}/${p.year}`, time: `${p.hour}:${p.minute}:${p.second}` };
}

export function formatDurationText(hoursValue: number) {
  const hours = Number(hoursValue) || 0;
  const days = Math.floor(hours / 24);
  const remaining = Math.round((hours - days * 24) * 100) / 100;
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  if (days > 0) return `${days} วัน ${fmt(remaining)} ชม.`;
  return `${fmt(hours)} ชม.`;
}

const URGENCY_TO_THAI: Record<string, 'ปกติ' | 'เร่งด่วน' | 'วิกฤต'> = {
  normal: 'ปกติ',
  urgent: 'เร่งด่วน',
  critical: 'วิกฤต',
};

const MOVEMENT_TO_THAI: Record<string, string> = {
  receive: 'รับเข้า',
  issue: 'เบิกใช้',
  branch_issue: 'จ่ายสาขา',
  loan_out: 'ยืมทดสอบ',
  assembly_out: 'นำไปประกอบ',
  return_in: 'คืนคลัง',
  cancel_in: 'ยกเลิกใบเบิก',
  adjust: 'ปรับยอด',
};

const MATERIAL_STATUS_TO_THAI: Record<string, MaterialRequestItem['status']> = {
  pending: 'รออนุมัติ',
  approved: 'อนุมัติแล้ว',
  erp_issued: 'เบิก ERP แล้ว',
  rejected: 'ปฏิเสธ',
};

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

// ----------------------------------------------------------------------
// Queries
// ----------------------------------------------------------------------

type TicketRow = {
  id: number;
  ticket_no: string;
  queue_no: number | null;
  created_at: Date;
  reporter_id: number | null;
  reporter_name: string;
  reporter_dept: string | null;
  reporter_phone: string | null;
  technician_id: number | null;
  technician_name: string | null;
  technician_phone: string | null;
  closer_name: string | null;
  working_with: string | null;
  service_receiver: string | null;
  category_name: string | null;
  section_name: string | null;
  zone_name: string | null;
  category_short: string | null;
  issue: string;
  device_name: string | null;
  location: string | null;
  category_id: number | null;
  section_id: number | null;
  zone_id: number | null;
  asset_id: number | null;
  asset_code: string | null;
  breakdown_group: string | null;
  urgency: string;
  status: RepairTicket['status'];
  carried_over: boolean;
  critical: boolean;
  duration_hours: string | number;
  parts_cost: string | number;
  vat_cost: string | number;
  extra_cost: string | number;
  labor_cost: string | number;
  external_service_cost: string | number;
  travel_cost: string | number;
  repair_result: string | null;
  inspection_result: string | null;
  inspection_note: string | null;
  reporter_signature_url: string | null;
  reporter_signature_name: string | null;
  reporter_signed_at: Date | null;
  inspected_at: Date | null;
  vendor_name: string | null;
  vendor_phone: string | null;
  vendor_appointment_at: Date | null;
  vendor_quote_no: string | null;
  vendor_cost: string | number;
  vendor_note: string | null;
  replacement_reason: string | null;
  replacement_items: string | null;
  replacement_budget: string | number;
  replacement_approver: string | null;
  accepted_at: Date | null;
  closed_at: Date | null;
};

export async function getTickets(): Promise<RepairTicket[]> {
  const [ticketsRes, logsRes, attachmentsRes] = await Promise.all([
    query<TicketRow>(
      `SELECT t.id, t.ticket_no, t.queue_no, t.created_at,
              t.reporter_id, t.reporter_name, t.reporter_dept, t.reporter_phone,
              t.technician_id, t.technician_name, t.technician_phone, t.closer_name,
              t.working_with, t.service_receiver,
              c.name AS category_name, s.name AS section_name, z.name AS zone_name,
              t.category_id, t.section_id, t.zone_id, t.asset_id,
              t.category_short, t.issue, t.device_name, t.location,
              t.asset_code, t.breakdown_group, t.urgency, t.status,
              t.carried_over, t.critical, t.duration_hours,
              t.parts_cost, t.vat_cost, t.extra_cost,
              t.labor_cost, t.external_service_cost, t.travel_cost,
              t.repair_result, t.inspection_result, t.inspection_note,
              t.reporter_signature_url, t.reporter_signature_name, t.reporter_signed_at,
              t.inspected_at, t.vendor_name, t.vendor_phone, t.vendor_appointment_at,
              t.vendor_quote_no, t.vendor_cost, t.vendor_note,
              t.replacement_reason, t.replacement_items, t.replacement_budget,
              t.replacement_approver,
              t.accepted_at, t.closed_at
       FROM tickets t
       LEFT JOIN master_data c ON c.id = t.category_id
       LEFT JOIN master_data s ON s.id = t.section_id
       LEFT JOIN master_data z ON z.id = t.zone_id
       ORDER BY t.created_at DESC`
    ),
    query<{
      id: number;
      ticket_id: number;
      by_name: string;
      logged_at: Date;
      detail: string;
    }>(
      `SELECT id, ticket_id, by_name, logged_at, detail
       FROM ticket_repair_logs
       ORDER BY logged_at ASC`
    ),
    query<{
      id: number;
      ticket_id: number;
      attachment_type: 'reporter_photo' | 'closing_photo';
      file_path: string;
      file_name: string | null;
    }>(
      `SELECT id, ticket_id, attachment_type::text AS attachment_type, file_path, file_name
       FROM ticket_attachments
       ORDER BY ticket_id, attachment_type, sort_order, id`
    ),
  ]);

  const logsByTicket = new Map<number, RepairTicket['repairLogs']>();
  for (const log of logsRes.rows) {
    const list = logsByTicket.get(log.ticket_id) ?? [];
    list.push({
      id: String(log.id),
      by: log.by_name,
      at: formatBuddhistFull(log.logged_at) ?? '',
      detail: log.detail,
    });
    logsByTicket.set(log.ticket_id, list);
  }

  const photosByTicket = new Map<number, RepairTicket['photos']>();
  for (const photo of attachmentsRes.rows) {
    const list = photosByTicket.get(photo.ticket_id) ?? [];
    list.push({
      id: String(photo.id),
      type: photo.attachment_type,
      url: photo.file_path,
      fileName: photo.file_name ?? undefined,
    });
    photosByTicket.set(photo.ticket_id, list);
  }

  return ticketsRes.rows.map((row) => ({
    id: row.ticket_no,
    queueNo: row.queue_no,
    createdAt: formatBuddhistFull(row.created_at) ?? '',
    createdShort: formatBuddhistShort(row.created_at) ?? '',
    reporterId: row.reporter_id !== null ? String(row.reporter_id) : undefined,
    reporterName: row.reporter_name,
    reporterDept: row.reporter_dept ?? '',
    technicianName: row.technician_name ?? '-',
    technicianId: row.technician_id !== null ? String(row.technician_id) : undefined,
    closerName: row.closer_name ?? undefined,
    reporterPhone: row.reporter_phone ?? undefined,
    technicianPhone: row.technician_phone ?? undefined,
    deviceName: row.device_name ?? undefined,
    zone: row.zone_name ?? undefined,
    assetCode: row.asset_code ?? undefined,
    breakdownGroup: row.breakdown_group ?? undefined,
    urgency: URGENCY_TO_THAI[row.urgency] ?? 'ปกติ',
    workingWith: row.working_with ?? undefined,
    serviceReceiver: row.service_receiver ?? undefined,
    repairLogs: logsByTicket.get(row.id),
    photos: photosByTicket.get(row.id) ?? [],
    section: (row.section_name ?? '-') as RepairTicket['section'],
    category: (row.category_name ?? '-') as RepairTicket['category'],
    categoryId: row.category_id !== null ? String(row.category_id) : undefined,
    sectionId: row.section_id !== null ? String(row.section_id) : undefined,
    zoneId: row.zone_id !== null ? String(row.zone_id) : undefined,
    assetId: row.asset_id !== null ? String(row.asset_id) : undefined,
    categoryShort: row.category_short ?? '',
    issue: row.issue,
    location: row.location ?? '',
    durationText: formatDurationText(Number(row.duration_hours)),
    durationHours: Number(row.duration_hours),
    status: row.status,
    carriedOver: row.carried_over,
    critical: row.critical,
    partsCost: Number(row.parts_cost),
    extraCost: Number(row.extra_cost),
    vatCost: Number(row.vat_cost),
    laborCost: Number(row.labor_cost),
    externalServiceCost: Number(row.external_service_cost),
    travelCost: Number(row.travel_cost),
    repairResult: row.repair_result ?? undefined,
    inspectionResult: row.inspection_result ?? undefined,
    inspectionNote: row.inspection_note ?? undefined,
    reporterSignatureUrl: row.reporter_signature_url ?? undefined,
    reporterSignatureName: row.reporter_signature_name ?? undefined,
    reporterSignedAt: row.reporter_signed_at
      ? (formatBuddhistFull(row.reporter_signed_at) ?? undefined)
      : undefined,
    inspectedAt: row.inspected_at ? (formatBuddhistFull(row.inspected_at) ?? undefined) : undefined,
    vendorName: row.vendor_name ?? undefined,
    vendorPhone: row.vendor_phone ?? undefined,
    vendorAppointmentAt: row.vendor_appointment_at
      ? (formatBuddhistFull(row.vendor_appointment_at) ?? undefined)
      : undefined,
    vendorQuoteNo: row.vendor_quote_no ?? undefined,
    vendorCost: Number(row.vendor_cost),
    vendorNote: row.vendor_note ?? undefined,
    replacementReason: row.replacement_reason ?? undefined,
    replacementItems: row.replacement_items ?? undefined,
    replacementBudget: Number(row.replacement_budget),
    replacementApprover: row.replacement_approver ?? undefined,
    acceptedAt: row.accepted_at ? (formatBuddhistFull(row.accepted_at) ?? undefined) : undefined,
    closedAt: row.closed_at ? (formatBuddhistFull(row.closed_at) ?? undefined) : undefined,
  }));
}

export type MemberSectionOption = {
  id: string;
  code: string;
  name: string;
};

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

export async function getSpareParts(): Promise<SparePartItem[]> {
  const res = await query<{
    id: number;
    code: string;
    barcode: string | null;
    name: string;
    unit: string;
    cost_per_unit: string | number;
    cost_incl_vat: string | number;
    price_mode: string;
    vat_rate: string | number | null;
    reorder_point: number;
    stock_qty: number;
    category_name: string | null;
    image_url: string | null;
    erp_material_code: string | null;
    supplier_name: string | null;
    storage_location: string | null;
    is_external_purchase: boolean;
  }>(
    `SELECT p.id, p.code, p.barcode, p.name, p.unit, p.cost_per_unit, p.cost_incl_vat,
            p.price_mode, p.vat_rate, p.reorder_point, p.stock_qty, m.name AS category_name,
            p.image_url, p.erp_material_code, p.supplier_name, p.storage_location,
            p.is_external_purchase
     FROM spare_parts p
     LEFT JOIN master_data m ON m.id = p.category_id
     ORDER BY p.code`
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    code: row.code,
    barcode: row.barcode ?? '',
    name: row.name,
    unit: row.unit,
    costPerUnit: Number(row.cost_per_unit),
    reorderPoint: row.reorder_point,
    stockQty: row.stock_qty,
    category: row.category_name ?? '',
    imageUrl: row.image_url ?? '',
    erpMaterialCode: row.erp_material_code ?? '',
    supplierName: row.supplier_name ?? '',
    storageLocation: row.storage_location ?? 'คลังพื้นห้องเทคนิค',
    isExternalPurchase: row.is_external_purchase,
    priceMode: row.price_mode === 'incl' ? 'incl' : 'excl',
    vatRate: row.vat_rate === null ? null : Number(row.vat_rate),
    costInclVat: Number(row.cost_incl_vat),
  }));
}

export async function getStockMovements(): Promise<StockMovement[]> {
  const res = await query<{
    id: number;
    occurred_at: Date;
    part_name: string;
    movement_type: string;
    quantity_change: number;
    balance_after: number;
    ref_doc: string | null;
    actor_name: string;
  }>(
    `SELECT id, occurred_at, part_name, movement_type, quantity_change,
            balance_after, ref_doc, actor_name
     FROM stock_movements
     ORDER BY occurred_at DESC`
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    timestamp: formatBuddhistMinutes(row.occurred_at) ?? '',
    partName: row.part_name,
    type: (MOVEMENT_TO_THAI[row.movement_type] ?? row.movement_type) as StockMovement['type'],
    change: row.quantity_change,
    balance: row.balance_after,
    refDoc: row.ref_doc ?? '-',
    actor: row.actor_name,
  }));
}

export async function getMaterialRequests(): Promise<MaterialRequestItem[]> {
  const res = await query<{
    request_no: string;
    ticket_no: string;
    part_code: string;
    part_name: string;
    qty: number;
    unit: string;
    requester_name: string;
    status: string;
    erp_doc_no: string | null;
    created_at: Date;
    note: string | null;
    amount: string | null;
  }>(
    `SELECT mr.request_no, t.ticket_no, mr.part_code, mr.part_name,
            mr.qty, mr.unit, mr.requester_name, mr.status,
            mr.erp_doc_no, mr.created_at, mr.note,
            (mr.qty * COALESCE(sp.cost_per_unit, 0)) AS amount
     FROM material_requests mr
     JOIN tickets t ON t.id = mr.ticket_id
     LEFT JOIN spare_parts sp ON sp.id = mr.part_id
     ORDER BY mr.created_at ASC`
  );

  return res.rows.map((row) => ({
    id: row.request_no,
    jobId: row.ticket_no,
    partCode: row.part_code,
    partName: row.part_name,
    qty: row.qty,
    unit: row.unit,
    requester: row.requester_name,
    status: MATERIAL_STATUS_TO_THAI[row.status] ?? 'รออนุมัติ',
    erpDocNo: row.erp_doc_no ?? '-',
    createdAt: formatBuddhistMinutes(row.created_at) ?? '',
    note: row.note ?? '-',
    amount: Number(row.amount ?? 0),
  }));
}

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

export async function getNasTokens(): Promise<NasTokenItem[]> {
  const res = await query<{
    id: number;
    name: string;
    masked_token: string;
    status: 'active' | 'revoked';
    created_at: Date;
    last_used_at: Date | null;
    last_used_ip: string | null;
    revoked_at: Date | null;
  }>(
    `SELECT id, name, masked_token, status, created_at, last_used_at, last_used_ip, revoked_at
     FROM nas_tokens
     ORDER BY created_at DESC`
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    name: row.name,
    maskedToken: row.masked_token,
    createdAt: formatBuddhistFull(row.created_at) ?? '',
    lastUsed: row.last_used_at ? (formatBuddhistFull(row.last_used_at) ?? '-') : 'ยังไม่เคยใช้งาน',
    lastUsedIp: row.last_used_ip ?? undefined,
    revokedAt: row.revoked_at ? (formatBuddhistFull(row.revoked_at) ?? undefined) : undefined,
    status: row.status === 'active' ? 'ใช้งานอยู่' : 'ยกเลิกแล้ว',
  }));
}

export type BackupSummary = {
  tableCount: number;
  totalRows: number;
  imageCount: number;
  imageSizeBytes: number;
  lastBackup: {
    finishedAt: string;
    mode: 'manual' | 'auto_pull';
    sizeBytes: number;
  } | null;
};

export async function getBackupSummary(): Promise<BackupSummary> {
  const [countResults, imageRes, lastRes] = await Promise.all([
    Promise.all(
      BACKUP_TABLES.map((table) => query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM ${table}`))
    ),
    query<{ image_count: number; image_size_bytes: string }>(
      `SELECT
         ((SELECT COUNT(*) FROM ticket_attachments) +
          (SELECT COUNT(*) FROM stock_transfer_evidence))::int AS image_count,
         (COALESCE((SELECT SUM(size_bytes) FROM ticket_attachments), 0) +
          COALESCE((SELECT SUM(size_bytes) FROM stock_transfer_evidence), 0)) AS image_size_bytes`
    ),
    query<{ mode: string; finished_at: Date | null; size_bytes: string | null }>(
      `SELECT mode::text AS mode, finished_at, size_bytes
       FROM backup_runs
       WHERE status = 'success'
       ORDER BY finished_at DESC NULLS LAST, id DESC
       LIMIT 1`
    ),
  ]);

  const totalRows = countResults.reduce((sum, res) => sum + Number(res.rows[0]?.count ?? 0), 0);
  const imageRow = imageRes.rows[0];
  const lastRow = lastRes.rows[0];

  return {
    tableCount: BACKUP_TABLES.length,
    totalRows,
    imageCount: Number(imageRow?.image_count ?? 0),
    imageSizeBytes: Number(imageRow?.image_size_bytes ?? 0),
    lastBackup: lastRow
      ? {
          finishedAt: formatBuddhistMinutes(lastRow.finished_at) ?? '-',
          mode: lastRow.mode === 'auto_pull' ? 'auto_pull' : 'manual',
          sizeBytes: Number(lastRow.size_bytes ?? 0),
        }
      : null,
  };
}

// ----------------------------------------------------------------------
// Notifications / App settings
// ----------------------------------------------------------------------

export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  refType: string | null;
  refId: string | null;
  read: boolean;
  createdAt: string;
};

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

export async function getAppSetting<T>(key: string, fallback: T): Promise<T> {
  const res = await query<{ value: T }>(`SELECT value FROM app_settings WHERE key = $1 LIMIT 1`, [key]);
  if (res.rowCount === 0) return fallback;
  return res.rows[0].value ?? fallback;
}

// ----------------------------------------------------------------------
// Maintenance Intelligence (computed from tickets + assets)
// ----------------------------------------------------------------------

export type IntelligenceSummary = {
  breakdowns: number;
  linkedMachines: number;
  repeatBreakdowns: number;
  avgMttrHours: number;
};

export type IntelligenceData = {
  machines: MachineReliability[];
  summary: IntelligenceSummary;
};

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

// ----------------------------------------------------------------------
// Branch issue / transfer + stock reports
// ----------------------------------------------------------------------

export type BranchOption = {
  id: string;
  code: string;
  name: string;
};

export type BranchTransferItemView = {
  id: string;
  partId: string;
  partCode: string;
  partName: string;
  barcode: string;
  qty: number;
  unit: string;
  unitCost: number;
  amount: number;
};

export type BranchTransferDocView = {
  id: string;
  docNo: string;
  mode: 'branch' | 'loan' | 'assembly';
  sourceBranchName: string;
  destBranchName: string;
  sourceAddress: string;
  transferAt: string;
  keyerName: string;
  senderName: string;
  receiverName: string;
  note: string;
  status: 'draft' | 'confirmed' | 'cancelled';
  totalQty: number;
  totalAmount: number;
  items: BranchTransferItemView[];
};

export type StockReportFilters = {
  tab: 'stock' | 'in' | 'out' | 'move';
  period: 'day' | 'monthly' | 'years' | 'custom';
  date?: string;
  month?: string;
  from?: string;
  to?: string;
  search?: string;
};

export type StockReportRow = {
  key: string;
  date: string;
  code: string;
  name: string;
  unit: string;
  movementType: string;
  qty: number;
  change: number;
  balance: number;
  stockQty: number;
  reorderPoint: number;
  costPerUnit: number;
  value: number;
  refDoc: string;
  actor: string;
};

export type StockReportData = {
  summary: {
    skuCount: number;
    totalStockQty: number;
    receivedQty: number;
    issuedQty: number;
    totalStockValue: number;
  };
  range: { from: string; to: string };
  rows: StockReportRow[];
};

function todayBangkok() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function normalizeDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return value;
}

function resolveReportRange(filters: StockReportFilters) {
  const today = todayBangkok();
  if (filters.period === 'day') {
    const date = normalizeDate(filters.date) ?? today;
    return { from: date, to: date };
  }
  if (filters.period === 'monthly') {
    const month = /^\d{4}-\d{2}$/.test(filters.month ?? '') ? filters.month! : today.slice(0, 7);
    const [y, m] = month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, '0')}` };
  }
  if (filters.period === 'years') {
    const month = /^\d{4}-\d{2}$/.test(filters.month ?? '') ? filters.month! : today.slice(0, 7);
    const year = month.slice(0, 4);
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }
  let from = normalizeDate(filters.from) ?? `${today.slice(0, 7)}-01`;
  let to = normalizeDate(filters.to) ?? today;
  if (from > to) [from, to] = [to, from];
  return { from, to };
}

export async function getStockReport(filters: StockReportFilters): Promise<StockReportData> {
  const search = (filters.search ?? '').trim();
  const searchParam = search ? `%${search}%` : '';
  const range = resolveReportRange(filters);

  const [partsSummaryRes, movementsSummaryRes] = await Promise.all([
    query<{
      sku_count: number;
      total_stock_qty: number;
      total_stock_value: string;
    }>(
      `SELECT COUNT(*)::int AS sku_count,
              COALESCE(SUM(stock_qty), 0)::int AS total_stock_qty,
              COALESCE(SUM(stock_qty * cost_per_unit), 0) AS total_stock_value
       FROM spare_parts
       WHERE is_active
         AND ($1 = '' OR code ILIKE $1 OR name ILIKE $1)`,
      [searchParam]
    ),
    query<{ received_qty: number; issued_qty: number }>(
      `SELECT
         COALESCE(SUM(quantity_change) FILTER (WHERE movement_type = 'receive'), 0)::int AS received_qty,
         COALESCE(SUM(ABS(quantity_change)) FILTER (
           WHERE movement_type IN ('issue', 'branch_issue', 'loan_out', 'assembly_out')
         ), 0)::int AS issued_qty
       FROM stock_movements m
       LEFT JOIN spare_parts p ON p.id = m.part_id
       WHERE (m.occurred_at AT TIME ZONE 'Asia/Bangkok')::date BETWEEN $1::date AND $2::date
         AND ($3 = '' OR p.code ILIKE $3 OR m.part_name ILIKE $3)`,
      [range.from, range.to, searchParam]
    ),
  ]);

  let rows: StockReportRow[] = [];

  if (filters.tab === 'stock') {
    const res = await query<{
      id: number;
      code: string;
      name: string;
      unit: string;
      stock_qty: number;
      reorder_point: number;
      cost_per_unit: string;
      value: string;
    }>(
      `SELECT id, code, name, unit, stock_qty, reorder_point, cost_per_unit,
              (stock_qty * cost_per_unit) AS value
       FROM spare_parts
       WHERE is_active
         AND ($1 = '' OR code ILIKE $1 OR name ILIKE $1)
       ORDER BY code`,
      [searchParam]
    );
    rows = res.rows.map((row) => ({
      key: `part-${row.id}`,
      date: '-',
      code: row.code,
      name: row.name,
      unit: row.unit,
      movementType: 'คงเหลือ',
      qty: row.stock_qty,
      change: 0,
      balance: row.stock_qty,
      stockQty: row.stock_qty,
      reorderPoint: row.reorder_point,
      costPerUnit: Number(row.cost_per_unit),
      value: Number(row.value),
      refDoc: '-',
      actor: '-',
    }));
  } else {
    const typeFilter =
      filters.tab === 'in'
        ? `AND m.movement_type = 'receive'`
        : filters.tab === 'out'
          ? `AND m.movement_type IN ('issue', 'branch_issue', 'loan_out', 'assembly_out')`
          : '';
    const res = await query<{
      id: number;
      occurred_at: Date;
      part_code: string | null;
      part_name: string;
      unit: string | null;
      movement_type: string;
      quantity_change: number;
      balance_after: number;
      ref_doc: string | null;
      actor_name: string;
    }>(
      `SELECT m.id, m.occurred_at, p.code AS part_code, m.part_name, p.unit,
              m.movement_type::text AS movement_type, m.quantity_change,
              m.balance_after, m.ref_doc, m.actor_name
       FROM stock_movements m
       LEFT JOIN spare_parts p ON p.id = m.part_id
       WHERE (m.occurred_at AT TIME ZONE 'Asia/Bangkok')::date BETWEEN $1::date AND $2::date
         AND ($3 = '' OR p.code ILIKE $3 OR m.part_name ILIKE $3)
         ${typeFilter}
       ORDER BY m.occurred_at DESC
       LIMIT 300`,
      [range.from, range.to, searchParam]
    );
    rows = res.rows.map((row) => {
      const qty =
        filters.tab === 'out' ? Math.abs(row.quantity_change) : row.quantity_change;
      return {
        key: `mv-${row.id}`,
        date: formatBuddhistMinutes(row.occurred_at) ?? '',
        code: row.part_code ?? '-',
        name: row.part_name,
        unit: row.unit ?? '-',
        movementType: MOVEMENT_TO_THAI[row.movement_type] ?? row.movement_type,
        qty,
        change: row.quantity_change,
        balance: row.balance_after,
        stockQty: row.balance_after,
        reorderPoint: 0,
        costPerUnit: 0,
        value: 0,
        refDoc: row.ref_doc ?? '-',
        actor: row.actor_name,
      };
    });
  }

  const partsSummary = partsSummaryRes.rows[0];
  const movementsSummary = movementsSummaryRes.rows[0];

  return {
    range,
    summary: {
      skuCount: Number(partsSummary?.sku_count ?? 0),
      totalStockQty: Number(partsSummary?.total_stock_qty ?? 0),
      receivedQty: Number(movementsSummary?.received_qty ?? 0),
      issuedQty: Number(movementsSummary?.issued_qty ?? 0),
      totalStockValue: Number(partsSummary?.total_stock_value ?? 0),
    },
    rows,
  };
}

export type BranchIssueInitialData = {
  branches: BranchOption[];
  parts: SparePartItem[];
  docs: BranchTransferDocView[];
  initialReport: StockReportData;
  today: string;
  month: string;
};

export async function getBranchIssueInitialData(): Promise<BranchIssueInitialData> {
  const today = todayBangkok();
  const month = today.slice(0, 7);
  const [parts, docsRes, itemsRes, initialReport] = await Promise.all([
    getSpareParts(),
    query<{
      id: number;
      doc_no: string;
      mode: 'branch' | 'loan' | 'assembly';
      source_branch_name: string;
      dest_branch_name: string;
      source_address: string | null;
      transfer_at: Date;
      keyer_name: string;
      sender_name: string | null;
      receiver_name: string | null;
      note: string | null;
      status: 'draft' | 'confirmed' | 'cancelled';
      total_qty: number;
      total_amount: string;
    }>(
      `SELECT id, doc_no, mode::text AS mode, source_branch_name, dest_branch_name,
              source_address, transfer_at, keyer_name, sender_name, receiver_name,
              note, status::text AS status, total_qty, total_amount
       FROM stock_transfer_docs
       ORDER BY created_at DESC
       LIMIT 50`
    ),
    query<{
      id: number;
      doc_id: number;
      part_id: number | null;
      part_code: string;
      part_name: string;
      barcode: string | null;
      qty: number;
      unit: string;
      unit_cost: string;
      amount: string;
    }>(
      `SELECT id, doc_id, part_id, part_code, part_name, barcode, qty, unit, unit_cost, amount
       FROM stock_transfer_items
       ORDER BY id`
    ),
    getStockReport({ tab: 'stock', period: 'monthly', month }),
  ]);

  const itemsByDoc = new Map<number, BranchTransferItemView[]>();
  for (const item of itemsRes.rows) {
    const list = itemsByDoc.get(item.doc_id) ?? [];
    list.push({
      id: String(item.id),
      partId: item.part_id !== null ? String(item.part_id) : '',
      partCode: item.part_code,
      partName: item.part_name,
      barcode: item.barcode ?? '',
      qty: item.qty,
      unit: item.unit,
      unitCost: Number(item.unit_cost),
      amount: Number(item.amount),
    });
    itemsByDoc.set(item.doc_id, list);
  }

  const docs: BranchTransferDocView[] = docsRes.rows.map((row) => ({
    id: String(row.id),
    docNo: row.doc_no,
    mode: row.mode,
    sourceBranchName: row.source_branch_name,
    destBranchName: row.dest_branch_name,
    sourceAddress: row.source_address ?? '',
    transferAt: formatBuddhistFull(row.transfer_at) ?? '',
    keyerName: row.keyer_name,
    senderName: row.sender_name ?? '',
    receiverName: row.receiver_name ?? '',
    note: row.note ?? '',
    status: row.status,
    totalQty: row.total_qty,
    totalAmount: Number(row.total_amount),
    items: itemsByDoc.get(row.id) ?? [],
  }));

  return {
    branches: ALL_BRANCHES.map((name, index) => ({
      id: String(index + 1),
      code: '',
      name,
    })),
    parts,
    docs,
    initialReport,
    today,
    month,
  };
}
