'use server';

import type { PoolClient } from 'pg';
import type { TicketStatus } from './theme';
import type {
  TicketPhoto,
  NasTokenItem,
  MemberAccount,
  SparePartItem,
  StockMovement,
  MasterDataItem,
  MaterialRequestItem,
} from './mock-data';

import path from 'node:path';
import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { mkdir, writeFile } from 'node:fs/promises';

import { query, withTransaction } from 'src/lib/db';
import { type McRole, type McUser, hashPassword, getCurrentUser, generateTempPassword } from 'src/lib/auth';

import { isKnownBranch } from './branches';
import {
  calculatePartCost,
  type SparePartPriceMode,
  DEFAULT_STORAGE_LOCATION,
} from './spare-part-pricing';
import {
  getMembers,
  getNasTokens,
  formatBuddhistFull,
  type SettingsAsset,
  type SettingsPmPlan,
  MASTER_GROUP_TO_THAI,
  type StockReportData,
  formatBuddhistMinutes,
  type NotificationItem,
  MASTER_GROUP_FROM_THAI,
  getNotificationsForUser,
  type StockReportFilters,
  getStockReport as queryStockReport,
} from './server-data';

// ----------------------------------------------------------------------
// Constants / helpers
// ----------------------------------------------------------------------

const TICKET_STATUSES: TicketStatus[] = [
  'waiting',
  'accepted',
  'repairing',
  'waiting_parts',
  'waiting_vendor',
  'done',
  'need_replace',
  'waiting_inspect',
  'closed',
  'cancelled',
];

const STATUS_LABELS: Record<TicketStatus, string> = {
  waiting: 'รอช่างรับ',
  accepted: 'รับงาน',
  repairing: 'กำลังซ่อม',
  waiting_parts: 'รออะไหล่',
  waiting_vendor: 'รอผู้รับเหมา',
  done: 'ซ่อมเสร็จ',
  need_replace: 'ต้องเปลี่ยนใหม่',
  waiting_inspect: 'รอตรวจรับ',
  closed: 'ปิดงาน',
  cancelled: 'ยกเลิกงาน',
};

// เส้นทางสถานะตาม Flowchart — การส่งตรวจรับ/ปิดงานมี action เฉพาะแยกต่างหาก
const ALLOWED_STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  waiting: [],
  accepted: ['repairing'],
  repairing: ['waiting_parts', 'waiting_vendor', 'done', 'need_replace'],
  waiting_parts: ['repairing'],
  waiting_vendor: ['repairing'],
  done: ['repairing', 'need_replace'],
  need_replace: ['repairing', 'done'],
  waiting_inspect: ['repairing'],
  closed: [],
  cancelled: [],
};

const MEMBER_ROLE_COLUMNS = {
  reporter: 'is_reporter',
  technician: 'is_technician',
  supervisor: 'is_supervisor',
  admin: 'is_admin',
} as const;

const MEMBER_STATUS_VALUES = {
  ใช้งาน: 'active',
  ระงับชั่วคราว: 'suspended',
} as const;

const CATEGORY_SHORT_BY_CODE: Record<string, string> = {
  'JOB-EL': 'ไฟ',
  'JOB-IT': 'ไอ',
  'JOB-GEN': 'ซ่',
  'JOB-UTIL': 'สา',
  'JOB-ASRS': 'AS',
  'JOB-PM-ASRS': 'PM',
};

const URGENCY_FROM_THAI: Record<string, 'normal' | 'urgent' | 'critical'> = {
  ปกติ: 'normal',
  เร่งด่วน: 'urgent',
  วิกฤต: 'critical',
  normal: 'normal',
  urgent: 'urgent',
  critical: 'critical',
};

const MOVEMENT_TYPE_TO_THAI: Record<string, StockMovement['type']> = {
  receive: 'รับเข้า',
  issue: 'เบิกใช้',
  branch_issue: 'จ่ายสาขา',
  loan_out: 'ยืมทดสอบ',
  assembly_out: 'นำไปประกอบ',
  return_in: 'คืนคลัง',
  cancel_in: 'ยกเลิกใบเบิก',
  adjust: 'ปรับยอด',
};

const TRANSFER_MOVEMENT_TYPE: Record<'branch' | 'loan' | 'assembly', string> = {
  branch: 'branch_issue',
  loan: 'loan_out',
  assembly: 'assembly_out',
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const IMAGE_EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/bmp': 'bmp',
};

type ActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

async function requireActor(required: McRole[] = []): Promise<{ user: McUser } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: 'กรุณาเข้าสู่ระบบ' };
  if (required.length > 0 && !required.some((role) => user.roles[role])) {
    return { error: 'ไม่มีสิทธิ์ดำเนินการนี้' };
  }
  return { user };
}

function errText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

async function audit(
  client: PoolClient | null,
  actor: McUser,
  action: string,
  entityType: string | null,
  entityId: string | number | null,
  detail?: unknown
) {
  const sql = `INSERT INTO audit_logs (actor_id, actor_name, action, entity_type, entity_id, detail)
               VALUES ($1, $2, $3, $4, $5, $6::jsonb)`;
  const params = [
    actor.id,
    actor.fullName,
    action,
    entityType,
    entityId !== null && entityId !== undefined ? String(entityId) : null,
    detail !== undefined ? JSON.stringify(detail) : null,
  ];
  if (client) await client.query(sql, params);
  else await query(sql, params);
}

function revalidateTickets() {
  [
    '/dashboard/maintenance-control',
    '/dashboard/maintenance-control/accept',
    '/dashboard/maintenance-control/closed',
    '/dashboard/maintenance-control/overview',
    '/dashboard/maintenance-control/history',
    '/dashboard/maintenance-control/realtime-report',
    '/dashboard/maintenance-control/tv-realtime',
    '/dashboard/maintenance-control/intelligence',
  ].forEach((p) => revalidatePath(p));
}

function revalidateStock() {
  [
    '/dashboard/maintenance-control/spare-parts',
    '/dashboard/maintenance-control/material-request',
    '/dashboard/maintenance-control/branch-issue',
    '/dashboard/maintenance-control/overview',
    '/dashboard/maintenance-control/history',
    '/dashboard/maintenance-control',
  ].forEach((p) => revalidatePath(p));
}

function bangkokDateParts() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return { yyyy: map.year, mm: map.month, dd: map.day };
}

function bangkokDateStamp() {
  const { yyyy, mm, dd } = bangkokDateParts();
  return `${yyyy}${mm}${dd}`;
}

function revalidateSettings() {
  ['/dashboard/maintenance-control/settings', '/dashboard/maintenance-control/intelligence'].forEach(
    (p) => revalidatePath(p)
  );
}

async function nextTicketNo(client: PoolClient) {
  const { yyyy, mm } = bangkokDateParts();
  const prefix = `MT-${yyyy.slice(2)}${mm}-`;
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1)::bigint)`, [prefix]);
  const res = await client.query<{ ticket_no: string }>(
    `SELECT ticket_no FROM tickets
     WHERE ticket_no LIKE $1
     ORDER BY ticket_no DESC
     LIMIT 1`,
    [`${prefix}%`]
  );
  const lastSeq = res.rows[0]
    ? Number.parseInt(res.rows[0].ticket_no.slice(prefix.length), 10) || 0
    : 0;
  return `${prefix}${String(lastSeq + 1).padStart(5, '0')}`;
}

async function nextMaterialRequestNo(client: PoolClient) {
  const { yyyy, mm } = bangkokDateParts();
  const prefix = `MR-${yyyy.slice(2)}${mm}-`;
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1)::bigint)`, [prefix]);
  const res = await client.query<{ request_no: string }>(
    `SELECT request_no FROM material_requests
     WHERE request_no LIKE $1
     ORDER BY request_no DESC
     LIMIT 1`,
    [`${prefix}%`]
  );
  const lastSeq = res.rows[0]
    ? Number.parseInt(res.rows[0].request_no.slice(prefix.length), 10) || 0
    : 0;
  return `${prefix}${String(lastSeq + 1).padStart(3, '0')}`;
}

async function nextTransferDocNo(client: PoolClient, prefixCode: string) {
  const prefix = `${prefixCode}-${bangkokDateStamp().slice(2)}-`;
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1)::bigint)`, [prefix]);
  const res = await client.query<{ doc_no: string }>(
    `SELECT doc_no FROM stock_transfer_docs
     WHERE doc_no LIKE $1
     ORDER BY doc_no DESC
     LIMIT 1`,
    [`${prefix}%`]
  );
  const lastSeq = res.rows[0] ? Number.parseInt(res.rows[0].doc_no.slice(prefix.length), 10) || 0 : 0;
  return `${prefix}${String(lastSeq + 1).padStart(4, '0')}`;
}

async function nextStockReceiveRef(client: PoolClient) {
  const prefix = `GR-${bangkokDateStamp().slice(2)}-`;
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1)::bigint)`, [prefix]);
  const res = await client.query<{ ref_doc: string | null }>(
    `SELECT ref_doc FROM stock_movements
     WHERE ref_doc LIKE $1
     ORDER BY ref_doc DESC
     LIMIT 1`,
    [`${prefix}%`]
  );
  const lastSeq = res.rows[0]?.ref_doc
    ? Number.parseInt(res.rows[0].ref_doc.slice(prefix.length), 10) || 0
    : 0;
  return `${prefix}${String(lastSeq + 1).padStart(4, '0')}`;
}

async function nextReturnDocNo(client: PoolClient, prefixCode: string) {
  const prefix = `${prefixCode}-${bangkokDateStamp().slice(2)}-`;
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1)::bigint)`, [prefix]);
  const res = await client.query<{ doc_no: string }>(
    `SELECT doc_no FROM stock_returns
     WHERE doc_no LIKE $1
     ORDER BY doc_no DESC
     LIMIT 1`,
    [`${prefix}%`]
  );
  const lastSeq = res.rows[0] ? Number.parseInt(res.rows[0].doc_no.slice(prefix.length), 10) || 0 : 0;
  return `${prefix}${String(lastSeq + 1).padStart(4, '0')}`;
}

function parseLocalDateTime(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return new Date();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}:00+07:00`);
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}+07:00`);
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function validateImageFile(file: File) {
  if (!file || file.size <= 0) throw new Error('ไฟล์รูปภาพว่างเปล่า');
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('ไฟล์รูปภาพต้องมีขนาดไม่เกิน 10 MB');
  const mime = (file.type || '').toLowerCase();
  if (!mime.startsWith('image/')) throw new Error('รองรับเฉพาะไฟล์รูปภาพเท่านั้น');
  const ext = IMAGE_EXT_BY_MIME[mime];
  if (!ext) throw new Error('รองรับเฉพาะรูปภาพ JPG, PNG, WEBP, GIF, HEIC หรือ BMP');
  return { mime, ext };
}

function fileCapturedAt(file: File) {
  if (file.lastModified && file.lastModified > 0) return new Date(file.lastModified);
  return new Date();
}

async function saveImageFile(file: File, folder: string) {
  const { mime, ext } = validateImageFile(file);
  const safeFolder = folder.replace(/[^a-zA-Z0-9_/-]/g, '');
  const dir = path.join(process.cwd(), 'public', 'uploads', safeFolder);
  await mkdir(dir, { recursive: true });
  const storedName = `${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, storedName), buffer);
  return {
    filePath: `/uploads/${safeFolder}/${storedName}`,
    fileName: file.name || storedName,
    mimeType: mime,
    sizeBytes: file.size,
    capturedAt: fileCapturedAt(file),
  };
}

function isFileEntry(value: unknown): value is File {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as File).arrayBuffer === 'function' &&
    typeof (value as File).size === 'number'
  );
}

function formFiles(formData: FormData, key: string) {
  return formData.getAll(key).filter(isFileEntry);
}

function formFile(formData: FormData, key: string) {
  const value = formData.get(key);
  return isFileEntry(value) ? value : null;
}

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

type SparePartDbRow = {
  id: number;
  code: string;
  barcode: string | null;
  name: string;
  unit: string;
  cost_per_unit: string | number;
  reorder_point: number;
  stock_qty: number;
  category_name?: string | null;
  image_url?: string | null;
  erp_material_code?: string | null;
  supplier_name?: string | null;
  storage_location?: string | null;
  is_external_purchase?: boolean | null;
  price_mode?: string | null;
  vat_rate?: string | number | null;
  cost_incl_vat?: string | number | null;
};

function mapSparePartRow(row: SparePartDbRow): SparePartItem {
  return {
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
    storageLocation: row.storage_location ?? DEFAULT_STORAGE_LOCATION,
    isExternalPurchase: Boolean(row.is_external_purchase),
    priceMode: row.price_mode === 'incl' ? 'incl' : 'excl',
    vatRate: row.vat_rate === null || row.vat_rate === undefined ? null : Number(row.vat_rate),
    costInclVat: Number(row.cost_incl_vat ?? row.cost_per_unit ?? 0),
  };
}

type MovementDbRow = {
  id: number;
  occurred_at: Date | string;
  part_name: string;
  movement_type: string;
  quantity_change: number;
  balance_after: number;
  ref_doc: string | null;
  actor_name: string;
};

function mapMovementRow(row: MovementDbRow): StockMovement {
  return {
    id: String(row.id),
    timestamp: formatBuddhistMinutes(row.occurred_at) ?? '',
    partName: row.part_name,
    type: MOVEMENT_TYPE_TO_THAI[row.movement_type] ?? 'ปรับยอด',
    change: row.quantity_change,
    balance: row.balance_after,
    refDoc: row.ref_doc ?? '-',
    actor: row.actor_name,
  };
}

// ----------------------------------------------------------------------
// Ticket form options
// ----------------------------------------------------------------------

export type TicketFormOptions = {
  categories: { id: string; code: string; name: string }[];
  zones: { id: string; code: string; name: string }[];
  sections: { id: string; code: string; name: string }[];
  assets: { id: string; code: string; name: string }[];
  technicians: { id: string; name: string; phone?: string }[];
};

export async function getTicketFormOptions(): Promise<TicketFormOptions> {
  const actor = await requireActor();
  if ('error' in actor) {
    return { categories: [], zones: [], sections: [], assets: [], technicians: [] };
  }

  const [cats, zones, sections, assets, technicians] = await Promise.all([
    query<{ id: number; code: string; name: string }>(
      `SELECT id, code, name FROM master_data
       WHERE group_code = 'job_category' AND is_active
       ORDER BY sort_order, code`
    ),
    query<{ id: number; code: string; name: string }>(
      `SELECT id, code, name FROM master_data
       WHERE group_code = 'zone' AND is_active
       ORDER BY sort_order, code`
    ),
    query<{ id: number; code: string; name: string }>(
      `SELECT id, code, name FROM master_data
       WHERE group_code = 'section' AND is_active
       ORDER BY sort_order, code`
    ),
    query<{ id: number; code: string; name: string }>(
      `SELECT id, asset_code AS code, name FROM assets
       WHERE is_active
       ORDER BY asset_code`
    ),
    query<{ id: number; full_name: string; phone: string | null }>(
      `SELECT id, full_name, phone FROM users
       WHERE is_technician AND account_status = 'active'
       ORDER BY full_name`
    ),
  ]);

  return {
    categories: cats.rows.map((r) => ({ id: String(r.id), code: r.code, name: r.name })),
    zones: zones.rows.map((r) => ({ id: String(r.id), code: r.code, name: r.name })),
    sections: sections.rows.map((r) => ({ id: String(r.id), code: r.code, name: r.name })),
    assets: assets.rows.map((r) => ({ id: String(r.id), code: r.code, name: r.name })),
    technicians: technicians.rows.map((r) => ({
      id: String(r.id),
      name: r.full_name,
      phone: r.phone ?? undefined,
    })),
  };
}

// ----------------------------------------------------------------------
// Tickets
// ----------------------------------------------------------------------

export async function createTicket(formData: FormData): Promise<ActionResult<{ ticketNo: string }>> {
  try {
    const actor = await requireActor(['reporter', 'technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false, error: actor.error };
    const user = actor.user;

    const categoryIdRaw = formString(formData, 'categoryId');
    const categoryId = Number(categoryIdRaw);
    if (!categoryIdRaw || !Number.isInteger(categoryId)) {
      return { ok: false, error: 'กรุณาเลือกประเภทงาน' };
    }

    const issue = formString(formData, 'issue');
    if (!issue) return { ok: false, error: 'กรุณาระบุปัญหาที่พบ' };

    const location = formString(formData, 'location') || null;
    const deviceNameInput = formString(formData, 'deviceName');
    const urgencyRaw = formString(formData, 'urgency') || 'normal';
    const urgency = URGENCY_FROM_THAI[urgencyRaw];
    if (!urgency) return { ok: false, error: 'ระดับความเร่งด่วนไม่ถูกต้อง' };

    const zoneIdRaw = formString(formData, 'zoneId');
    const zoneId = zoneIdRaw ? Number(zoneIdRaw) : null;
    if (zoneIdRaw && !Number.isInteger(zoneId)) return { ok: false, error: 'โซนไม่ถูกต้อง' };

    const assetIdRaw = formString(formData, 'assetId');
    const assetId = assetIdRaw ? Number(assetIdRaw) : null;
    if (assetIdRaw && !Number.isInteger(assetId)) return { ok: false, error: 'อุปกรณ์ไม่ถูกต้อง' };

    const photoFiles = formFiles(formData, 'photos');
    if (photoFiles.length === 0) {
      return { ok: false, error: 'กรุณาแนบรูปงานที่แจ้งซ่อมอย่างน้อย 1 รูป' };
    }
    for (const file of photoFiles) validateImageFile(file);

    const ticketNo = await withTransaction(async (client) => {
      const categoryRes = await client.query<{ id: number; code: string; name: string }>(
        `SELECT id, code, name FROM master_data
         WHERE id = $1 AND group_code = 'job_category' AND is_active
         LIMIT 1`,
        [categoryId]
      );
      if (categoryRes.rowCount === 0) throw new Error('ไม่พบประเภทงานที่เลือก');
      const category = categoryRes.rows[0];

      let zoneIdNum: number | null = null;
      if (zoneId !== null) {
        const zoneRes = await client.query(
          `SELECT id FROM master_data WHERE id = $1 AND group_code = 'zone' AND is_active`,
          [zoneId]
        );
        if (zoneRes.rowCount === 0) throw new Error('ไม่พบโซนที่เลือก');
        zoneIdNum = zoneId;
      }

      let assetIdNum: number | null = null;
      let assetCode: string | null = null;
      let deviceName = deviceNameInput || null;
      if (assetId !== null) {
        const assetRes = await client.query<{ id: number; asset_code: string; name: string }>(
          `SELECT id, asset_code, name FROM assets WHERE id = $1 AND is_active LIMIT 1`,
          [assetId]
        );
        if (assetRes.rowCount === 0) throw new Error('ไม่พบอุปกรณ์ที่เลือก');
        assetIdNum = assetRes.rows[0].id;
        assetCode = assetRes.rows[0].asset_code;
        if (!deviceName) deviceName = assetRes.rows[0].name;
      }

      let sectionId = user.sectionId;
      if (sectionId === null) {
        const secRes = await client.query<{ id: number }>(
          `SELECT id FROM master_data
           WHERE group_code = 'section' AND is_active
           ORDER BY sort_order, code
           LIMIT 1`
        );
        sectionId = secRes.rows[0]?.id ?? null;
      }

      const no = await nextTicketNo(client);
      const queueRes = await client.query<{ next_queue: number }>(
        `SELECT COALESCE(MAX(queue_no), 0)::int + 1 AS next_queue
         FROM tickets
         WHERE status NOT IN ('closed', 'cancelled')`
      );
      const queueNo = Number(queueRes.rows[0]?.next_queue ?? 1);
      const categoryShort = CATEGORY_SHORT_BY_CODE[category.code] ?? category.name.slice(0, 2);

      const inserted = await client.query<{ id: number }>(
        `INSERT INTO tickets (
           ticket_no, queue_no, reporter_id, reporter_name, reporter_dept, reporter_phone,
           section_id, category_id, category_short, issue, device_name, location,
           zone_id, asset_id, asset_code, urgency, status, source, created_by
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::urgency_level, 'waiting', 'user', $3)
         RETURNING id`,
        [
          no,
          queueNo,
          user.id,
          user.fullName,
          user.department,
          user.phone,
          sectionId,
          category.id,
          categoryShort,
          issue,
          deviceName,
          location,
          zoneIdNum,
          assetIdNum,
          assetCode,
          urgency,
        ]
      );
      const ticketId = inserted.rows[0].id;

      await client.query(
        `INSERT INTO ticket_status_history (ticket_id, from_status, to_status, changed_by, changed_by_name, note)
         VALUES ($1, NULL, 'waiting', $2, $3, 'สร้างใบแจ้งซ่อม')`,
        [ticketId, user.id, user.fullName]
      );

      for (let i = 0; i < photoFiles.length; i += 1) {
        const saved = await saveImageFile(photoFiles[i], `tickets/${no}`);
        await client.query(
          `INSERT INTO ticket_attachments (
             ticket_id, attachment_type, file_path, file_name, mime_type, size_bytes,
             captured_at, uploaded_by, sort_order
           )
           VALUES ($1, 'reporter_photo', $2, $3, $4, $5, $6, $7, $8)`,
          [
            ticketId,
            saved.filePath,
            saved.fileName,
            saved.mimeType,
            saved.sizeBytes,
            saved.capturedAt,
            user.id,
            i,
          ]
        );
      }

      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, ref_type, ref_id)
         VALUES (NULL, 'ใบแจ้งซ่อมใหม่', $1, 'ticket_created', 'ticket', $2)`,
        [`${no} · ${issue}`, ticketId]
      );

      await audit(client, user, 'ticket.create', 'ticket', no, {
        categoryId: category.id,
        urgency,
        sectionId,
        zoneId: zoneIdNum,
        assetId: assetIdNum,
        attachmentCount: photoFiles.length,
      });

      return no;
    });

    revalidateTickets();
    return { ok: true, ticketNo };
  } catch (err) {
    return { ok: false, error: errText(err, 'สร้างใบแจ้งซ่อมไม่สำเร็จ') };
  }
}

export async function updateTicketStatus(ticketNo: string, status: string) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    if (!TICKET_STATUSES.includes(status as TicketStatus)) {
      return { ok: false as const, error: 'สถานะไม่ถูกต้อง' };
    }
    const nextStatus = status as TicketStatus;

    const result = await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number; status: TicketStatus }>(
        `SELECT id, status::text AS status FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];

      if (row.status !== nextStatus) {
        if (!ALLOWED_STATUS_TRANSITIONS[row.status].includes(nextStatus)) {
          throw new Error(
            `ไม่สามารถเปลี่ยนสถานะจาก "${STATUS_LABELS[row.status]}" เป็น "${STATUS_LABELS[nextStatus]}" ได้ตามขั้นตอนงาน`
          );
        }

        const repairResult =
          nextStatus === 'done'
            ? 'ซ่อมสำเร็จ'
            : nextStatus === 'need_replace'
              ? 'ต้องเปลี่ยนใหม่'
              : null;

        await client.query(
          `UPDATE tickets
           SET status = $2::ticket_status,
               repair_result = CASE
                 WHEN $2::ticket_status = 'repairing' THEN NULL
                 WHEN $5::text IS NOT NULL THEN $5::text
                 ELSE repair_result
               END,
               updated_at = now(),
               queue_no = CASE WHEN $2::ticket_status IN ('closed', 'cancelled') THEN NULL ELSE queue_no END,
               closed_at = CASE WHEN $2::ticket_status = 'closed' THEN COALESCE(closed_at, now()) ELSE closed_at END,
               closer_id = CASE WHEN $2::ticket_status = 'closed' THEN COALESCE(closer_id, $3) ELSE closer_id END,
               closer_name = CASE WHEN $2::ticket_status = 'closed' THEN COALESCE(closer_name, $4) ELSE closer_name END,
               accepted_at = CASE WHEN $2::ticket_status IN ('accepted', 'repairing') THEN COALESCE(accepted_at, now()) ELSE accepted_at END
           WHERE id = $1`,
          [row.id, nextStatus, user.id, user.fullName, repairResult]
        );

        await client.query(
          `INSERT INTO ticket_status_history (
             ticket_id, from_status, to_status, changed_by, changed_by_name, changed_at, note
           )
           VALUES ($1, $2::ticket_status, $3::ticket_status, $4, $5, now(), $6)`,
          [
            row.id,
            row.status,
            nextStatus,
            user.id,
            user.fullName,
            repairResult ? `บันทึกผลการซ่อม: ${repairResult}` : null,
          ]
        );

        await client.query(
          `INSERT INTO notifications (user_id, title, message, type, ref_type, ref_id)
           VALUES (NULL, 'อัปเดตสถานะงาน', $1, 'ticket_status', 'ticket', $2)`,
          [`${ticketNo} → ${STATUS_LABELS[nextStatus]}`, row.id]
        );

        await audit(client, user, 'ticket.status_change', 'ticket', ticketNo, {
          from: row.status,
          to: nextStatus,
        });
      }

      return row.id;
    });

    void result;
    revalidateTickets();
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกสถานะไม่สำเร็จ') };
  }
}

export type UpdateTicketDetailsPayload = {
  categoryId: string;
  deviceName?: string;
  location?: string;
  zoneId?: string;
  assetId?: string;
  assetCode?: string;
  breakdownGroup?: string;
  urgency?: string;
  issue: string;
};

export async function updateTicketDetails(ticketNo: string, payload: UpdateTicketDetailsPayload) {
  try {
    const actor = await requireActor(['technician', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const issue = (payload.issue ?? '').trim();
    if (!issue) return { ok: false as const, error: 'กรุณาระบุอาการที่พบ' };

    const categoryId = Number(payload.categoryId);
    if (!payload.categoryId || !Number.isInteger(categoryId)) {
      return { ok: false as const, error: 'กรุณาเลือกประเภทงาน' };
    }

    const urgencyRaw = (payload.urgency ?? 'normal').trim();
    const urgency = URGENCY_FROM_THAI[urgencyRaw];
    if (!urgency) return { ok: false as const, error: 'ระดับความเร่งด่วนไม่ถูกต้อง' };

    const zoneIdRaw = (payload.zoneId ?? '').trim();
    const zoneId = zoneIdRaw ? Number(zoneIdRaw) : null;
    if (zoneIdRaw && !Number.isInteger(zoneId)) {
      return { ok: false as const, error: 'โซนไม่ถูกต้อง' };
    }

    const assetIdRaw = (payload.assetId ?? '').trim();
    const assetId = assetIdRaw ? Number(assetIdRaw) : null;
    if (assetIdRaw && !Number.isInteger(assetId)) {
      return { ok: false as const, error: 'อุปกรณ์ไม่ถูกต้อง' };
    }

    await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number }>(
        `SELECT id FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const ticketId = ticketRes.rows[0].id;

      const categoryRes = await client.query<{ id: number }>(
        `SELECT id FROM master_data WHERE id = $1 AND group_code = 'job_category' AND is_active`,
        [categoryId]
      );
      if (categoryRes.rowCount === 0) throw new Error('ไม่พบประเภทงานที่เลือก');

      let zoneIdNum: number | null = null;
      if (zoneId !== null) {
        const zoneRes = await client.query(
          `SELECT id FROM master_data WHERE id = $1 AND group_code = 'zone' AND is_active`,
          [zoneId]
        );
        if (zoneRes.rowCount === 0) throw new Error('ไม่พบโซนที่เลือก');
        zoneIdNum = zoneId;
      }

      let assetIdNum: number | null = null;
      let assetCode = (payload.assetCode ?? '').trim() || null;
      if (assetId !== null) {
        const assetRes = await client.query<{ id: number; asset_code: string }>(
          `SELECT id, asset_code FROM assets WHERE id = $1 AND is_active LIMIT 1`,
          [assetId]
        );
        if (assetRes.rowCount === 0) throw new Error('ไม่พบอุปกรณ์ที่เลือก');
        assetIdNum = assetRes.rows[0].id;
        assetCode = assetRes.rows[0].asset_code;
      }

      await client.query(
        `UPDATE tickets
         SET category_id = $2,
             device_name = $3,
             location = $4,
             zone_id = $5,
             asset_id = $6,
             asset_code = $7,
             breakdown_group = $8,
             urgency = $9::urgency_level,
             issue = $10,
             updated_at = now()
         WHERE id = $1`,
        [
          ticketId,
          categoryId,
          (payload.deviceName ?? '').trim() || null,
          (payload.location ?? '').trim() || null,
          zoneIdNum,
          assetIdNum,
          assetCode,
          (payload.breakdownGroup ?? '').trim() || null,
          urgency,
          issue,
        ]
      );

      await audit(client, user, 'ticket.edit', 'ticket', ticketNo, {
        categoryId,
        deviceName: (payload.deviceName ?? '').trim() || null,
        location: (payload.location ?? '').trim() || null,
        zoneId: zoneIdNum,
        assetId: assetIdNum,
        assetCode,
        breakdownGroup: (payload.breakdownGroup ?? '').trim() || null,
        urgency,
      });
    });

    revalidateTickets();
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกการแก้ไขไม่สำเร็จ') };
  }
}

const URGENCY_TO_THAI: Record<string, 'ปกติ' | 'เร่งด่วน' | 'วิกฤต'> = {
  normal: 'ปกติ',
  urgent: 'เร่งด่วน',
  critical: 'วิกฤต',
};

export async function acceptTicket(ticketNo: string) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const result = await withTransaction(async (client) => {
      const ticketRes = await client.query<{
        id: number;
        status: TicketStatus;
        technician_id: number | null;
      }>(
        `SELECT id, status::text AS status, technician_id
         FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new Error('ใบงานนี้ปิดหรือยกเลิกแล้ว');
      }
      if (row.technician_id !== null && row.technician_id !== user.id) {
        throw new Error('งานนี้มีช่างผู้รับผิดชอบแล้ว');
      }

      const nextStatus: TicketStatus = row.status === 'waiting' ? 'accepted' : row.status;
      await client.query(
        `UPDATE tickets
         SET technician_id = $2,
             technician_name = $3,
             technician_phone = $4,
             accepted_at = COALESCE(accepted_at, now()),
             status = $5::ticket_status,
             updated_at = now()
         WHERE id = $1`,
        [row.id, user.id, user.fullName, user.phone, nextStatus]
      );

      if (row.status !== nextStatus) {
        await client.query(
          `INSERT INTO ticket_status_history (
             ticket_id, from_status, to_status, changed_by, changed_by_name, changed_at, note
           )
           VALUES ($1, $2::ticket_status, $3::ticket_status, $4, $5, now(), $6)`,
          [row.id, row.status, nextStatus, user.id, user.fullName, `รับงานโดย ${user.fullName}`]
        );
      }

      await audit(client, user, 'ticket.accept', 'ticket', ticketNo, { status: nextStatus });
      return { status: nextStatus };
    });

    revalidateTickets();
    return {
      ok: true as const,
      technicianId: String(user.id),
      technicianName: user.fullName,
      technicianPhone: user.phone ?? undefined,
      status: result.status,
      acceptedAt: formatBuddhistFull(new Date()) ?? undefined,
    };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'รับงานไม่สำเร็จ') };
  }
}

export async function assignTicket(ticketNo: string, technicianId: string, urgency: string) {
  try {
    const actor = await requireActor(['supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const techId = Number(technicianId);
    if (!technicianId || !Number.isInteger(techId)) {
      return { ok: false as const, error: 'กรุณาเลือกช่างผู้รับผิดชอบ' };
    }
    const urgencyKey = URGENCY_FROM_THAI[(urgency ?? '').trim() || 'normal'];
    if (!urgencyKey) return { ok: false as const, error: 'ระดับความเร่งด่วนไม่ถูกต้อง' };

    const result = await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number; status: TicketStatus }>(
        `SELECT id, status::text AS status FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new Error('ใบงานนี้ปิดหรือยกเลิกแล้ว');
      }

      const techRes = await client.query<{ id: number; full_name: string; phone: string | null }>(
        `SELECT id, full_name, phone FROM users
         WHERE id = $1 AND is_technician AND account_status = 'active'
         LIMIT 1`,
        [techId]
      );
      if (techRes.rowCount === 0) throw new Error('ไม่พบช่างผู้รับผิดชอบ');
      const tech = techRes.rows[0];

      const nextStatus: TicketStatus = row.status === 'waiting' ? 'accepted' : row.status;
      await client.query(
        `UPDATE tickets
         SET technician_id = $2,
             technician_name = $3,
             technician_phone = $4,
             urgency = $5::urgency_level,
             status = $6::ticket_status,
             accepted_at = CASE WHEN $6::ticket_status = 'accepted' THEN COALESCE(accepted_at, now()) ELSE accepted_at END,
             updated_at = now()
         WHERE id = $1`,
        [row.id, tech.id, tech.full_name, tech.phone, urgencyKey, nextStatus]
      );

      if (row.status !== nextStatus) {
        await client.query(
          `INSERT INTO ticket_status_history (
             ticket_id, from_status, to_status, changed_by, changed_by_name, changed_at, note
           )
           VALUES ($1, $2::ticket_status, $3::ticket_status, $4, $5, now(), $6)`,
          [row.id, row.status, nextStatus, user.id, user.fullName, `มอบหมายงานให้ ${tech.full_name}`]
        );
      }

      await audit(client, user, 'ticket.assign', 'ticket', ticketNo, {
        technicianId: tech.id,
        urgency: urgencyKey,
        status: nextStatus,
      });
      return {
        status: nextStatus,
        technicianId: String(tech.id),
        technicianName: tech.full_name,
        technicianPhone: tech.phone ?? undefined,
      };
    });

    revalidateTickets();
    return {
      ok: true as const,
      ...result,
      urgency: URGENCY_TO_THAI[urgencyKey],
    };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'มอบหมายงานไม่สำเร็จ') };
  }
}

export async function cancelTicket(ticketNo: string, reason: string) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const trimmed = (reason ?? '').trim();
    if (!trimmed) return { ok: false as const, error: 'กรุณาระบุเหตุผลการยกเลิก' };

    await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number; status: TicketStatus }>(
        `SELECT id, status::text AS status FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new Error('ใบงานนี้ปิดหรือยกเลิกแล้ว');
      }

      await client.query(
        `UPDATE tickets
         SET status = 'cancelled', queue_no = NULL, updated_at = now()
         WHERE id = $1`,
        [row.id]
      );
      await client.query(
        `INSERT INTO ticket_status_history (
           ticket_id, from_status, to_status, changed_by, changed_by_name, changed_at, note
         )
         VALUES ($1, $2::ticket_status, 'cancelled', $3, $4, now(), $5)`,
        [row.id, row.status, user.id, user.fullName, trimmed]
      );
      await audit(client, user, 'ticket.cancel', 'ticket', ticketNo, {
        from: row.status,
        reason: trimmed,
      });
    });

    revalidateTickets();
    return { ok: true as const, status: 'cancelled' as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'ยกเลิกใบงานไม่สำเร็จ') };
  }
}

export type TicketExpenseType = 'labor' | 'external' | 'travel' | 'other';

export type TicketExpenseInput = {
  type: TicketExpenseType;
  detail?: string;
  amount: number;
};

export async function saveTicketExpenses(ticketNo: string, items: TicketExpenseInput[]) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const cleanItems = Array.isArray(items) ? items : [];
    const totals: Record<TicketExpenseType, number> = { labor: 0, external: 0, travel: 0, other: 0 };
    for (const item of cleanItems) {
      const amount = Number(item.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        return { ok: false as const, error: 'จำนวนเงินไม่ถูกต้อง' };
      }
      if (!(item.type in totals)) {
        return { ok: false as const, error: 'ประเภทค่าใช้จ่ายไม่ถูกต้อง' };
      }
      totals[item.type] += amount;
    }
    const total = totals.labor + totals.external + totals.travel + totals.other;
    let savedExtraCost = total;

    await withTransaction(async (client) => {
      const ticketRes = await client.query<{
        id: number;
        status: TicketStatus;
        vendor_cost: string | number;
      }>(
        `SELECT id, status::text AS status, vendor_cost FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new Error('ใบงานนี้ปิดหรือยกเลิกแล้ว');
      }

      const vendorCost = Number(row.vendor_cost ?? 0);
      const totalIncludingVendor = total + vendorCost;
      savedExtraCost = totalIncludingVendor;

      await client.query(
        `UPDATE tickets
         SET labor_cost = $2,
             external_service_cost = $3,
             travel_cost = $4,
             extra_cost = $5,
             updated_at = now()
         WHERE id = $1`,
        [row.id, totals.labor, totals.external, totals.travel, totalIncludingVendor]
      );
      await audit(client, user, 'ticket.expenses', 'ticket', ticketNo, {
        items: cleanItems.map((item) => ({
          type: item.type,
          detail: (item.detail ?? '').trim(),
          amount: Number(item.amount),
        })),
        totals,
        vendorCost,
        extraCost: totalIncludingVendor,
      });
    });

    revalidateTickets();
    return {
      ok: true as const,
      laborCost: totals.labor,
      externalServiceCost: totals.external,
      travelCost: totals.travel,
      extraCost: savedExtraCost,
    };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกค่าใช้จ่ายไม่สำเร็จ') };
  }
}

export async function addRepairDetailLog(ticketNo: string, detail: string) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const trimmed = (detail ?? '').trim();
    if (!trimmed) return { ok: false as const, error: 'กรุณาระบุรายละเอียดการซ่อม' };

    const log = await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number; status: TicketStatus }>(
        `SELECT id, status::text AS status FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new Error('ใบงานนี้ปิดหรือยกเลิกแล้ว');
      }

      const inserted = await client.query<{ id: number; logged_at: Date }>(
        `INSERT INTO ticket_repair_logs (ticket_id, by_user_id, by_name, detail)
         VALUES ($1, $2, $3, $4)
         RETURNING id, logged_at`,
        [row.id, user.id, user.fullName, trimmed]
      );
      await client.query(`UPDATE tickets SET updated_at = now() WHERE id = $1`, [row.id]);
      await audit(client, user, 'ticket.repair_log', 'ticket', ticketNo, { detail: trimmed });
      return {
        id: String(inserted.rows[0].id),
        by: user.fullName,
        at: formatBuddhistFull(inserted.rows[0].logged_at) ?? '',
        detail: trimmed,
      };
    });

    revalidateTickets();
    return { ok: true as const, log };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกรายละเอียดการซ่อมไม่สำเร็จ') };
  }
}

export async function saveRepairTeam(ticketNo: string, workingWith: string, serviceReceiver: string) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const working = (workingWith ?? '').trim();
    const receiver = (serviceReceiver ?? '').trim();

    await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number; status: TicketStatus }>(
        `SELECT id, status::text AS status FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new Error('ใบงานนี้ปิดหรือยกเลิกแล้ว');
      }

      await client.query(
        `UPDATE tickets
         SET working_with = $2, service_receiver = $3, updated_at = now()
         WHERE id = $1`,
        [row.id, working || null, receiver || null]
      );
      await audit(client, user, 'ticket.repair_team', 'ticket', ticketNo, {
        workingWith: working || null,
        serviceReceiver: receiver || null,
      });
    });

    revalidateTickets();
    return {
      ok: true as const,
      workingWith: working || undefined,
      serviceReceiver: receiver || undefined,
    };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกผู้ร่วมงานไม่สำเร็จ') };
  }
}

export type VendorDetailsPayload = {
  vendorName: string;
  vendorPhone?: string;
  appointmentAt?: string;
  quoteNo?: string;
  cost?: number | string;
  note?: string;
};

export async function saveVendorDetails(ticketNo: string, payload: VendorDetailsPayload) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const vendorName = (payload.vendorName ?? '').trim();
    if (!vendorName) return { ok: false as const, error: 'กรุณาระบุชื่อผู้รับเหมา' };

    const cost = Number(payload.cost ?? 0);
    if (!Number.isFinite(cost) || cost < 0) {
      return { ok: false as const, error: 'ค่าบริการผู้รับเหมาไม่ถูกต้อง' };
    }

    const appointmentRaw = (payload.appointmentAt ?? '').trim();
    const appointmentAt = appointmentRaw ? parseLocalDateTime(appointmentRaw) : null;
    const vendorPhone = (payload.vendorPhone ?? '').trim();
    const quoteNo = (payload.quoteNo ?? '').trim();
    const note = (payload.note ?? '').trim();

    const result = await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number; status: TicketStatus }>(
        `SELECT id, status::text AS status FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new Error('ใบงานนี้ปิดหรือยกเลิกแล้ว');
      }

      await client.query(
        `UPDATE tickets
         SET vendor_name = $2,
             vendor_phone = NULLIF($3, ''),
             vendor_appointment_at = $4,
             vendor_quote_no = NULLIF($5, ''),
             vendor_cost = $6,
             vendor_note = NULLIF($7, ''),
             extra_cost = labor_cost + external_service_cost + travel_cost + $6
               + GREATEST(extra_cost - labor_cost - external_service_cost - travel_cost - vendor_cost, 0),
             updated_at = now()
         WHERE id = $1`,
        [row.id, vendorName, vendorPhone, appointmentAt, quoteNo, cost, note]
      );

      await audit(client, user, 'ticket.vendor_details', 'ticket', ticketNo, {
        vendorName,
        vendorPhone: vendorPhone || null,
        appointmentAt: appointmentAt ? appointmentAt.toISOString() : null,
        quoteNo: quoteNo || null,
        cost,
        note: note || null,
      });
    });

    void result;
    revalidateTickets();
    return {
      ok: true as const,
      vendorName,
      vendorPhone: vendorPhone || undefined,
      vendorAppointmentAt: appointmentAt ? (formatBuddhistFull(appointmentAt) ?? undefined) : undefined,
      vendorQuoteNo: quoteNo || undefined,
      vendorCost: cost,
      vendorNote: note || undefined,
    };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกข้อมูลผู้รับเหมาไม่สำเร็จ') };
  }
}

export type ReplacementDetailsPayload = {
  reason: string;
  items?: string;
  budget?: number | string;
  approver?: string;
};

export async function saveReplacementDetails(ticketNo: string, payload: ReplacementDetailsPayload) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const reason = (payload.reason ?? '').trim();
    if (!reason) return { ok: false as const, error: 'กรุณาระบุสาเหตุที่ซ่อมไม่ได้' };

    const budget = Number(payload.budget ?? 0);
    if (!Number.isFinite(budget) || budget < 0) {
      return { ok: false as const, error: 'งบประมาณไม่ถูกต้อง' };
    }

    const items = (payload.items ?? '').trim();
    const approver = (payload.approver ?? '').trim();

    await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number; status: TicketStatus }>(
        `SELECT id, status::text AS status FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status !== 'need_replace') {
        throw new Error('บันทึกรายละเอียดต้องเปลี่ยนใหม่ได้เฉพาะสถานะ "ต้องเปลี่ยนใหม่" เท่านั้น');
      }

      await client.query(
        `UPDATE tickets
         SET replacement_reason = $2,
             replacement_items = NULLIF($3, ''),
             replacement_budget = $4,
             replacement_approver = NULLIF($5, ''),
             repair_result = 'ต้องเปลี่ยนใหม่',
             updated_at = now()
         WHERE id = $1`,
        [row.id, reason, items, budget, approver]
      );

      await audit(client, user, 'ticket.replacement_details', 'ticket', ticketNo, {
        reason,
        items: items || null,
        budget,
        approver: approver || null,
      });
    });

    revalidateTickets();
    return {
      ok: true as const,
      replacementReason: reason,
      replacementItems: items || undefined,
      replacementBudget: budget,
      replacementApprover: approver || undefined,
    };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกรายละเอียดต้องเปลี่ยนใหม่ไม่สำเร็จ') };
  }
}

export async function submitRepairToReporter(ticketNo: string, formData?: FormData) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const photoFiles = formData ? formFiles(formData, 'photos') : [];
    for (const file of photoFiles) validateImageFile(file);

    const addedPhotos: TicketPhoto[] = [];

    await withTransaction(async (client) => {
      const ticketRes = await client.query<{
        id: number;
        status: TicketStatus;
        reporter_id: number | null;
        repair_result: string | null;
      }>(
        `SELECT id, status::text AS status, reporter_id, repair_result
         FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new Error('ใบงานนี้ปิดหรือยกเลิกแล้ว');
      }
      if (row.status !== 'done' && row.status !== 'need_replace') {
        throw new Error('กรุณาบันทึกผลการซ่อมเป็น "ซ่อมเสร็จ" หรือ "ต้องเปลี่ยนใหม่" ก่อนส่งตรวจรับ');
      }

      const existingPhotoRes = await client.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count
         FROM ticket_attachments
         WHERE ticket_id = $1 AND attachment_type = 'closing_photo'`,
        [row.id]
      );
      const existingClosingCount = Number(existingPhotoRes.rows[0]?.count ?? 0);
      if (existingClosingCount + photoFiles.length === 0) {
        throw new Error('กรุณาแนบรูปหลังซ่อมอย่างน้อย 1 รูปก่อนส่งตรวจรับ');
      }

      const repairResult =
        row.repair_result ?? (row.status === 'need_replace' ? 'ต้องเปลี่ยนใหม่' : 'ซ่อมสำเร็จ');

      await client.query(
        `UPDATE tickets
         SET status = 'waiting_inspect',
             repair_result = $2,
             inspection_result = NULL,
             inspection_note = NULL,
             reporter_signature_url = NULL,
             reporter_signature_name = NULL,
             reporter_signed_at = NULL,
             inspected_by = NULL,
             inspected_at = NULL,
             updated_at = now()
         WHERE id = $1`,
        [row.id, repairResult]
      );
      await client.query(
        `INSERT INTO ticket_status_history (
           ticket_id, from_status, to_status, changed_by, changed_by_name, changed_at, note
         )
         VALUES ($1, $2::ticket_status, 'waiting_inspect', $3, $4, now(), $5)`,
        [row.id, row.status, user.id, user.fullName, 'ส่งงานให้ผู้แจ้งตรวจรับ']
      );
      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, ref_type, ref_id)
         VALUES ($1, 'งานซ่อมพร้อมตรวจรับ', $2, 'ticket_status', 'ticket', $3)`,
        [row.reporter_id, `${ticketNo} · รอตรวจรับ`, row.id]
      );

      if (photoFiles.length > 0) {
        const orderRes = await client.query<{ next_order: number }>(
          `SELECT COALESCE(MAX(sort_order) + 1, 0)::int AS next_order
           FROM ticket_attachments
           WHERE ticket_id = $1 AND attachment_type = 'closing_photo'`,
          [row.id]
        );
        const startOrder = Number(orderRes.rows[0]?.next_order ?? 0);
        for (let i = 0; i < photoFiles.length; i += 1) {
          const saved = await saveImageFile(photoFiles[i], `tickets/${ticketNo}`);
          const insertedPhoto = await client.query<{ id: number }>(
            `INSERT INTO ticket_attachments (
               ticket_id, attachment_type, file_path, file_name, mime_type, size_bytes,
               captured_at, uploaded_by, sort_order
             )
             VALUES ($1, 'closing_photo', $2, $3, $4, $5, $6, $7, $8)
             RETURNING id`,
            [
              row.id,
              saved.filePath,
              saved.fileName,
              saved.mimeType,
              saved.sizeBytes,
              saved.capturedAt,
              user.id,
              startOrder + i,
            ]
          );
          addedPhotos.push({
            id: String(insertedPhoto.rows[0].id),
            type: 'closing_photo',
            url: saved.filePath,
            fileName: saved.fileName,
          });
        }
      }

      await audit(client, user, 'ticket.submit_to_reporter', 'ticket', ticketNo, {
        from: row.status,
        to: 'waiting_inspect',
        attachmentCount: photoFiles.length,
        totalClosingPhotos: existingClosingCount + photoFiles.length,
      });
    });

    revalidateTickets();
    return { ok: true as const, status: 'waiting_inspect' as const, photos: addedPhotos };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'ส่งงานให้ผู้แจ้งไม่สำเร็จ') };
  }
}

export async function submitReporterInspection(ticketNo: string, formData: FormData) {
  try {
    const actor = await requireActor();
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const resultRaw = formString(formData, 'result');
    if (resultRaw !== 'accepted' && resultRaw !== 'rejected') {
      return { ok: false as const, error: 'กรุณาเลือกผลการตรวจรับ' };
    }
    const inspectionResult = resultRaw;
    const note = formString(formData, 'note');
    if (inspectionResult === 'rejected' && !note) {
      return { ok: false as const, error: 'กรุณาระบุเหตุผลที่ตรวจรับไม่ผ่าน' };
    }

    const signatureFile = formFile(formData, 'signature');
    if (!signatureFile) {
      return { ok: false as const, error: 'กรุณาลงลายเซ็นผู้แจ้งก่อนยืนยันผลตรวจรับ' };
    }
    validateImageFile(signatureFile);

    const signerNameInput = formString(formData, 'signerName');
    const signerName = signerNameInput || user.fullName;

    const inspection = await withTransaction(async (client) => {
      const ticketRes = await client.query<{
        id: number;
        ticket_no: string;
        status: TicketStatus;
        reporter_id: number | null;
        technician_id: number | null;
        reporter_name: string;
      }>(
        `SELECT id, ticket_no, status::text AS status, reporter_id, technician_id, reporter_name
         FROM tickets WHERE ticket_no = $1 FOR UPDATE`,
        [ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบใบแจ้งซ่อม');
      const row = ticketRes.rows[0];
      if (row.status !== 'waiting_inspect') {
        throw new Error('ตรวจรับได้เฉพาะใบงานสถานะ "รอตรวจรับ" เท่านั้น');
      }

      const isReporter = row.reporter_id !== null && row.reporter_id === user.id;
      const isStaff = user.roles.technician || user.roles.supervisor || user.roles.admin;
      if (!isReporter && !isStaff) {
        throw new Error('เฉพาะผู้แจ้งหรือช่าง/ผู้ดูแลระบบเท่านั้นที่ลงนามตรวจรับได้');
      }

      const savedSignature = await saveImageFile(signatureFile, `tickets/${ticketNo}/inspection`);
      const nextStatus: TicketStatus = inspectionResult === 'accepted' ? 'closed' : 'repairing';
      const historyNote =
        inspectionResult === 'accepted'
          ? `ผู้แจ้งตรวจรับและลงลายเซ็น: ${signerName}`
          : `ตรวจรับไม่ผ่าน: ${note}`;

      if (nextStatus === 'closed') {
        await client.query(
          `UPDATE tickets
           SET status = 'closed',
               inspection_result = 'accepted',
               inspection_note = NULLIF($2, ''),
               reporter_signature_url = $3,
               reporter_signature_name = $4,
               reporter_signed_at = now(),
               inspected_by = $5,
               inspected_at = now(),
               closed_at = now(),
               closer_id = COALESCE(closer_id, $5),
               closer_name = COALESCE(closer_name, $6),
               queue_no = NULL,
               updated_at = now()
           WHERE id = $1`,
          [row.id, note, savedSignature.filePath, signerName, user.id, user.fullName]
        );
      } else {
        await client.query(
          `UPDATE tickets
           SET status = 'repairing',
               inspection_result = 'rejected',
               inspection_note = NULLIF($2, ''),
               reporter_signature_url = $3,
               reporter_signature_name = $4,
               reporter_signed_at = now(),
               inspected_by = $5,
               inspected_at = now(),
               updated_at = now()
           WHERE id = $1`,
          [row.id, note, savedSignature.filePath, signerName, user.id]
        );
      }

      await client.query(
        `INSERT INTO ticket_status_history (
           ticket_id, from_status, to_status, changed_by, changed_by_name, changed_at, note
         )
         VALUES ($1, 'waiting_inspect', $2::ticket_status, $3, $4, now(), $5)`,
        [row.id, nextStatus, user.id, user.fullName, historyNote]
      );

      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, ref_type, ref_id)
         VALUES ($1, $2, $3, 'ticket_inspection', 'ticket', $4)`,
        [
          row.technician_id,
          inspectionResult === 'accepted' ? 'ผู้แจ้งตรวจรับงานแล้ว' : 'ผู้แจ้งไม่ผ่านการตรวจรับ',
          `${row.ticket_no} · ${inspectionResult === 'accepted' ? 'ปิดงานเรียบร้อย' : note}`,
          row.id,
        ]
      );

      await audit(client, user, 'ticket.reporter_inspection', 'ticket', ticketNo, {
        result: inspectionResult,
        signerName,
        note: note || null,
        signaturePath: savedSignature.filePath,
      });

      return {
        status: nextStatus,
        signatureUrl: savedSignature.filePath,
        signerName,
        signedAt: formatBuddhistFull(new Date()) ?? undefined,
        inspectionResult,
        inspectionNote: note || undefined,
      };
    });

    revalidateTickets();
    return { ok: true as const, ...inspection };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกผลตรวจรับไม่สำเร็จ') };
  }
}

// ----------------------------------------------------------------------
// Members / password reset
// ----------------------------------------------------------------------

export async function updateMemberRole(userId: string, role: string, value: boolean) {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const column = MEMBER_ROLE_COLUMNS[role as keyof typeof MEMBER_ROLE_COLUMNS];
    if (!column) return { ok: false as const, error: 'สิทธิ์ไม่ถูกต้อง' };
    const res = await query(
      `UPDATE users SET ${column} = $1, updated_at = now() WHERE id = $2`,
      [value, Number(userId)]
    );
    if (res.rowCount === 0) return { ok: false as const, error: 'ไม่พบผู้ใช้งาน' };
    await audit(null, actor.user, 'user.role_update', 'user', userId, { role, value });
    revalidatePath('/dashboard/maintenance-control/members');
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกสิทธิ์ไม่สำเร็จ') };
  }
}

export async function updateMemberAccountStatus(userId: string, status: string) {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const mapped = MEMBER_STATUS_VALUES[status as keyof typeof MEMBER_STATUS_VALUES];
    if (!mapped) return { ok: false as const, error: 'สถานะบัญชีไม่ถูกต้อง' };
    const res = await query(
      `UPDATE users SET account_status = $1::account_status, updated_at = now() WHERE id = $2`,
      [mapped, Number(userId)]
    );
    if (res.rowCount === 0) return { ok: false as const, error: 'ไม่พบผู้ใช้งาน' };
    if (mapped === 'suspended') {
      await query(`UPDATE user_sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`, [
        Number(userId),
      ]);
    }
    await audit(null, actor.user, 'user.status_update', 'user', userId, { status: mapped });
    revalidatePath('/dashboard/maintenance-control/members');
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกสถานะไม่สำเร็จ') };
  }
}

export async function resetMemberPassword(userId: string, newPassword?: string) {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };

    const id = Number(userId);
    if (!Number.isInteger(id)) return { ok: false as const, error: 'ผู้ใช้งานไม่ถูกต้อง' };

    const userRes = await query<{ id: number; employee_code: string; full_name: string }>(
      `SELECT id, employee_code, full_name FROM users WHERE id = $1 LIMIT 1`,
      [id]
    );
    if (userRes.rowCount === 0) return { ok: false as const, error: 'ไม่พบผู้ใช้งาน' };

    const custom = (newPassword ?? '').trim();
    if (custom) {
      if (custom.length < 8) {
        return { ok: false as const, error: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' };
      }
      if (
        !/[A-Z]/.test(custom) ||
        !/[a-z]/.test(custom) ||
        !/[0-9]/.test(custom) ||
        !/[^A-Za-z0-9]/.test(custom)
      ) {
        return {
          ok: false as const,
          error: 'รหัสผ่านต้องประกอบด้วย A-Z, a-z, ตัวเลข และอักขระพิเศษ',
        };
      }
    }
    const password = custom || generateTempPassword();
    const passwordHash = hashPassword(password);

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE users
         SET password_hash = $2, must_change_password = TRUE, password_changed_at = NULL, updated_at = now()
         WHERE id = $1`,
        [id, passwordHash]
      );
      await client.query(
        `UPDATE user_sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`,
        [id]
      );
      await audit(client, actor.user, 'user.reset_password', 'user', id, {
        employeeCode: userRes.rows[0].employee_code,
      });
    });

    revalidatePath('/dashboard/maintenance-control/members');
    return { ok: true as const, tempPassword: password, memberName: userRes.rows[0].full_name };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'รีเซ็ตรหัสผ่านไม่สำเร็จ') };
  }
}

export type MemberFormInput = {
  employeeCode: string;
  fullName: string;
  nickname?: string;
  department?: string;
  position?: string;
  sectionId?: string;
  phone?: string;
  roles?: Partial<MemberAccount['roles']>;
  password?: string;
};

function parseMemberInput(payload: MemberFormInput) {
  const employeeCode = (payload.employeeCode ?? '').trim();
  const fullName = (payload.fullName ?? '').trim();
  const nickname = (payload.nickname ?? '').trim();
  const department = (payload.department ?? '').trim();
  const position = (payload.position ?? '').trim();
  const phone = (payload.phone ?? '').trim();
  const sectionIdRaw = (payload.sectionId ?? '').trim();

  if (!employeeCode) throw new Error('กรุณากรอกรหัสพนักงาน');
  if (employeeCode.length > 20) throw new Error('รหัสพนักงานต้องไม่เกิน 20 ตัวอักษร');
  if (!fullName) throw new Error('กรุณากรอกชื่อ-นามสกุล');
  if (phone) {
    const digits = phone.replace(/[^0-9]/g, '');
    if (!(digits.length === 10 || (digits.length >= 3 && digits.length <= 6))) {
      throw new Error('เบอร์โทรต้องเป็นเบอร์มือถือ 10 หลัก หรือเบอร์ภายใน 3-6 หลัก');
    }
  }

  let sectionId: number | null = null;
  if (sectionIdRaw) {
    sectionId = Number(sectionIdRaw);
    if (!Number.isInteger(sectionId)) throw new Error('ส่วนงานไม่ถูกต้อง');
  }

  return {
    employeeCode,
    fullName,
    nickname: nickname || null,
    department: department || null,
    position: position || null,
    phone: phone || null,
    sectionId,
  };
}

async function assertSectionExists(client: PoolClient, sectionId: number | null) {
  if (sectionId === null) return null;
  const res = await client.query<{ name: string }>(
    `SELECT name FROM master_data WHERE id = $1 AND group_code = 'section' AND is_active LIMIT 1`,
    [sectionId]
  );
  if (res.rowCount === 0) throw new Error('ไม่พบส่วนงานที่เลือก');
  return res.rows[0].name;
}

export async function createMember(payload: MemberFormInput) {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const input = parseMemberInput(payload);
    const roles = payload.roles ?? {};
    const password = (payload.password ?? '').trim();
    if (password.length < 8) {
      return { ok: false as const, error: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' };
    }
    if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      return {
        ok: false as const,
        error: 'รหัสผ่านต้องประกอบด้วย A-Z, a-z, ตัวเลข และอักขระพิเศษ',
      };
    }
    const passwordHash = hashPassword(password);

    const member = await withTransaction(async (client): Promise<MemberAccount> => {
      const sectionName = await assertSectionExists(client, input.sectionId);
      const inserted = await client.query<{ id: number }>(
        `INSERT INTO users (
           employee_code, full_name, nickname, department, position, section_id, phone,
           password_hash, account_status, is_reporter, is_technician, is_supervisor, is_admin,
           must_change_password
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9, $10, $11, $12, TRUE)
         RETURNING id`,
        [
          input.employeeCode,
          input.fullName,
          input.nickname,
          input.department,
          input.position,
          input.sectionId,
          input.phone,
          passwordHash,
          Boolean(roles.reporter),
          Boolean(roles.technician),
          Boolean(roles.supervisor),
          Boolean(roles.admin),
        ]
      );
      const id = inserted.rows[0].id;
      await audit(client, user, 'user.create', 'user', id, {
        employeeCode: input.employeeCode,
        roles,
      });
      return {
        id: String(id),
        employeeCode: input.employeeCode,
        fullName: input.fullName,
        nickname: input.nickname ?? '',
        department: input.department ?? '',
        position: input.position ?? '',
        section: sectionName ?? '',
        phone: input.phone ?? '',
        online: false,
        lastSeen: '-',
        accountStatus: 'ใช้งาน',
        roles: {
          reporter: Boolean(roles.reporter),
          technician: Boolean(roles.technician),
          supervisor: Boolean(roles.supervisor),
          admin: Boolean(roles.admin),
        },
      };
    });

    revalidatePath('/dashboard/maintenance-control/members');
    return { ok: true as const, member };
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      return { ok: false as const, error: 'รหัสพนักงานนี้มีอยู่ในระบบแล้ว' };
    }
    return { ok: false as const, error: errText(err, 'เพิ่มบัญชีไม่สำเร็จ') };
  }
}

export async function updateMember(userId: string, payload: MemberFormInput) {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const id = Number(userId);
    if (!Number.isInteger(id)) return { ok: false as const, error: 'ผู้ใช้งานไม่ถูกต้อง' };
    const input = parseMemberInput(payload);

    const member = await withTransaction(async (client) => {
      const sectionName = await assertSectionExists(client, input.sectionId);
      const res = await client.query(
        `UPDATE users
         SET employee_code = $2,
             full_name = $3,
             nickname = $4,
             department = $5,
             position = $6,
             section_id = $7,
             phone = $8,
             updated_at = now()
         WHERE id = $1`,
        [
          id,
          input.employeeCode,
          input.fullName,
          input.nickname,
          input.department,
          input.position,
          input.sectionId,
          input.phone,
        ]
      );
      if (res.rowCount === 0) throw new Error('ไม่พบผู้ใช้งาน');
      await audit(client, user, 'user.update', 'user', id, {
        employeeCode: input.employeeCode,
        fullName: input.fullName,
      });
      return {
        employeeCode: input.employeeCode,
        fullName: input.fullName,
        nickname: input.nickname ?? '',
        department: input.department ?? '',
        position: input.position ?? '',
        section: sectionName ?? '',
        phone: input.phone ?? '',
      };
    });

    revalidatePath('/dashboard/maintenance-control/members');
    return { ok: true as const, member };
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      return { ok: false as const, error: 'รหัสพนักงานนี้มีอยู่ในระบบแล้ว' };
    }
    return { ok: false as const, error: errText(err, 'แก้ไขข้อมูลไม่สำเร็จ') };
  }
}

export async function refreshOnlineStatuses() {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    await query(
      `UPDATE users u
       SET online = EXISTS (
             SELECT 1 FROM user_sessions s
             WHERE s.user_id = u.id
               AND s.revoked_at IS NULL
               AND s.expires_at > now()
               AND s.last_active_at > now() - interval '2 minutes'
           ),
           last_seen_at = GREATEST(
             u.last_seen_at,
             (SELECT MAX(s.last_active_at) FROM user_sessions s WHERE s.user_id = u.id)
           ),
           updated_at = now()`
    );
    const members = await getMembers();
    revalidatePath('/dashboard/maintenance-control/members');
    return { ok: true as const, members };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'อัปเดตสถานะไม่สำเร็จ') };
  }
}

export async function fetchMemberPresence() {
  try {
    const actor = await requireActor();
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const members = await getMembers();
    const statuses: Record<string, { online: boolean; lastSeen: string }> = {};
    for (const member of members) {
      statuses[member.id] = { online: member.online, lastSeen: member.lastSeen };
    }
    return { ok: true as const, statuses };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'อัปเดตสถานะไม่สำเร็จ') };
  }
}

// ----------------------------------------------------------------------
// Material requests
// ----------------------------------------------------------------------

export async function createMaterialRequest(payload: {
  ticketNo: string;
  partId: string;
  qty: number;
  note?: string;
  requesterName?: string;
}) {
  try {
    const actor = await requireActor(['reporter', 'technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const qty = Math.floor(Number(payload.qty));
    if (!payload.ticketNo) return { ok: false as const, error: 'กรุณาเลือก Job' };
    if (!payload.partId) return { ok: false as const, error: 'กรุณาเลือกอะไหล่' };
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false as const, error: 'จำนวนต้องมากกว่า 0' };

    const item = await withTransaction(async (client) => {
      const ticketRes = await client.query<{ id: number; ticket_no: string; status: TicketStatus }>(
        `SELECT id, ticket_no, status::text AS status FROM tickets WHERE ticket_no = $1 LIMIT 1`,
        [payload.ticketNo]
      );
      if (ticketRes.rowCount === 0) throw new Error('ไม่พบ Job ที่เลือก');
      if (ticketRes.rows[0].status === 'closed' || ticketRes.rows[0].status === 'cancelled') {
        throw new Error('ไม่สามารถขอเบิกอะไหล่ให้ใบงานที่ปิดหรือยกเลิกแล้วได้');
      }

      const partRes = await client.query<{
        id: number;
        code: string;
        name: string;
        unit: string;
        cost_per_unit: string | number;
      }>(`SELECT id, code, name, unit, cost_per_unit FROM spare_parts WHERE id = $1 LIMIT 1`, [
        Number(payload.partId),
      ]);
      if (partRes.rowCount === 0) throw new Error('ไม่พบอะไหล่ที่เลือก');
      const part = partRes.rows[0];

      const requestNo = await nextMaterialRequestNo(client);
      const note = (payload.note ?? '').trim();
      const inserted = await client.query<{ created_at: Date }>(
        `INSERT INTO material_requests (
           request_no, ticket_id, part_id, part_code, part_name, qty, unit,
           requester_id, requester_name, status, erp_doc_no, note
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', NULL, NULLIF($10, ''))
         RETURNING created_at`,
        [
          requestNo,
          ticketRes.rows[0].id,
          part.id,
          part.code,
          part.name,
          qty,
          part.unit,
          user.id,
          user.fullName,
          note,
        ]
      );

      await audit(client, user, 'material_request.create', 'material_request', requestNo, {
        ticketNo: payload.ticketNo,
        partCode: part.code,
        qty,
      });

      const mapped: MaterialRequestItem = {
        id: requestNo,
        jobId: payload.ticketNo,
        partCode: part.code,
        partName: part.name,
        qty,
        unit: part.unit,
        requester: user.fullName,
        status: 'รออนุมัติ',
        erpDocNo: '-',
        createdAt: formatBuddhistMinutes(inserted.rows[0].created_at) ?? '',
        note: note || '-',
        amount: qty * Number(part.cost_per_unit),
      };
      return mapped;
    });

    revalidatePath('/dashboard/maintenance-control/material-request');
    revalidatePath('/dashboard/maintenance-control/history');
    return { ok: true as const, item };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'สร้างรายการไม่สำเร็จ') };
  }
}

async function issueMaterialRequestInternal(
  requestNo: string,
  allowedStatuses: string[],
  actionName: string
) {
  const actor = await requireActor(['supervisor', 'admin']);
  if ('error' in actor) return { ok: false as const, error: actor.error };
  const user = actor.user;

  const result = await withTransaction(async (client) => {
    const res = await client.query<{
      id: number;
      request_no: string;
      status: string;
      qty: number;
      part_id: number;
      part_name: string;
      erp_doc_no: string | null;
      stock_qty: number;
      cost_per_unit: string | number;
      ticket_id: number;
      ticket_no: string;
      ticket_status: TicketStatus;
    }>(
      `SELECT mr.id, mr.request_no, mr.status::text AS status, mr.qty, mr.part_id,
              mr.part_name, mr.erp_doc_no, sp.stock_qty, sp.cost_per_unit,
              t.id AS ticket_id, t.ticket_no, t.status::text AS ticket_status
       FROM material_requests mr
       JOIN spare_parts sp ON sp.id = mr.part_id
       JOIN tickets t ON t.id = mr.ticket_id
       WHERE mr.request_no = $1
       FOR UPDATE OF mr, sp, t`,
      [requestNo]
    );
    if (res.rowCount === 0) throw new Error('ไม่พบรายการขอเบิก');
    const row = res.rows[0];

    if (!allowedStatuses.includes(row.status)) {
      if (row.status === 'erp_issued') throw new Error('รายการนี้เบิก ERP แล้ว');
      if (row.status === 'rejected') throw new Error('รายการนี้ถูกปฏิเสธแล้ว');
      throw new Error('สถานะรายการไม่สามารถดำเนินการได้');
    }
    if (row.stock_qty < row.qty) {
      throw new Error(`สต๊อกอะไหล่ไม่เพียงพอ (คงเหลือ ${row.stock_qty} ${row.part_name})`);
    }

    const erpDocNo = row.erp_doc_no || `ERP-IS-${88250 + Number(row.id)}`;
    const newQty = row.stock_qty - row.qty;
    const partsCostAdded = row.qty * Number(row.cost_per_unit);

    await client.query(
      `UPDATE spare_parts SET stock_qty = $2, updated_at = now() WHERE id = $1`,
      [row.part_id, newQty]
    );
    await client.query(
      `INSERT INTO stock_movements (
         part_id, part_name, movement_type, quantity_change, balance_after,
         ref_doc, actor_id, actor_name, note
       )
       VALUES ($1, $2, 'issue', $3, $4, $5, $6, $7, $8)`,
      [
        row.part_id,
        row.part_name,
        -row.qty,
        newQty,
        erpDocNo,
        user.id,
        user.fullName,
        `Material request ${requestNo}`,
      ]
    );
    await client.query(
      `UPDATE material_requests
       SET status = 'erp_issued',
           erp_doc_no = $2,
           approved_by = COALESCE(approved_by, $3),
           approved_at = COALESCE(approved_at, now()),
           updated_at = now()
       WHERE id = $1`,
      [row.id, erpDocNo, user.id]
    );

    const resumeRepair = row.ticket_status === 'waiting_parts';
    await client.query(
      `UPDATE tickets
       SET parts_cost = parts_cost + $2,
           status = CASE WHEN $3 THEN 'repairing'::ticket_status ELSE status END,
           updated_at = now()
       WHERE id = $1`,
      [row.ticket_id, partsCostAdded, resumeRepair]
    );
    if (resumeRepair) {
      await client.query(
        `INSERT INTO ticket_status_history (
           ticket_id, from_status, to_status, changed_by, changed_by_name, changed_at, note
         )
         VALUES ($1, 'waiting_parts', 'repairing', $2, $3, now(), $4)`,
        [row.ticket_id, user.id, user.fullName, `เบิกอะไหล่ ${requestNo} แล้ว กลับเข้าสู่การซ่อม`]
      );
    }

    await audit(client, user, actionName, 'material_request', requestNo, {
      status: 'erp_issued',
      erpDocNo,
      qty: row.qty,
      stockAfter: newQty,
      ticketNo: row.ticket_no,
      ticketPartsCostAdded: partsCostAdded,
      ticketStatus: resumeRepair ? 'repairing' : row.ticket_status,
    });

    return {
      requestNo,
      erpDocNo,
      status: 'เบิก ERP แล้ว' as const,
      ticketNo: row.ticket_no,
      ticketStatus: resumeRepair ? ('repairing' as TicketStatus) : row.ticket_status,
      partsCostAdded,
    };
  });

  revalidateStock();
  revalidateTickets();
  return { ok: true as const, ...result };
}

export async function approveMaterialRequest(requestNo: string) {
  try {
    return await issueMaterialRequestInternal(requestNo, ['pending'], 'material_request.approve');
  } catch (err) {
    return { ok: false as const, error: errText(err, 'อนุมัติไม่สำเร็จ') };
  }
}

export async function issueMaterialRequest(requestNo: string) {
  try {
    return await issueMaterialRequestInternal(requestNo, ['approved'], 'material_request.issue');
  } catch (err) {
    return { ok: false as const, error: errText(err, 'เบิก ERP ไม่สำเร็จ') };
  }
}

export async function rejectMaterialRequest(requestNo: string, reason?: string) {
  try {
    const actor = await requireActor(['supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    await withTransaction(async (client) => {
      const res = await client.query<{ id: number; status: string }>(
        `SELECT id, status::text AS status FROM material_requests WHERE request_no = $1 FOR UPDATE`,
        [requestNo]
      );
      if (res.rowCount === 0) throw new Error('ไม่พบรายการขอเบิก');
      const row = res.rows[0];
      if (row.status === 'erp_issued') throw new Error('ไม่สามารถปฏิเสธรายการที่เบิก ERP แล้ว');
      if (row.status === 'rejected') throw new Error('รายการนี้ถูกปฏิเสธแล้ว');

      await client.query(
        `UPDATE material_requests SET status = 'rejected', updated_at = now() WHERE id = $1`,
        [row.id]
      );
      await audit(client, user, 'material_request.reject', 'material_request', requestNo, {
        reason: (reason ?? '').trim() || null,
      });
    });

    revalidateStock();
    return { ok: true as const, requestNo, status: 'ปฏิเสธ' as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'ปฏิเสธรายการไม่สำเร็จ') };
  }
}

// ----------------------------------------------------------------------
// Spare parts / stock
// ----------------------------------------------------------------------

export async function receiveStockByBarcode(barcode: string) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const code = barcode.trim();
    if (!code) return { ok: false as const, error: 'กรุณาระบุบาร์โค้ดหรือรหัสอะไหล่' };

    const result = await withTransaction(async (client) => {
      const partRes = await client.query<SparePartDbRow>(
        `SELECT p.id, p.code, p.barcode, p.name, p.unit, p.cost_per_unit, p.reorder_point,
                p.stock_qty, m.name AS category_name, p.image_url, p.erp_material_code,
                p.supplier_name, p.storage_location, p.is_external_purchase, p.price_mode,
                p.vat_rate, p.cost_incl_vat
         FROM spare_parts p
         LEFT JOIN master_data m ON m.id = p.category_id
         WHERE (p.barcode = $1 OR p.code = $1) AND p.is_active
         LIMIT 1
         FOR UPDATE OF p`,
        [code]
      );
      if (partRes.rowCount === 0) throw new Error('ไม่พบบาร์โค้ดหรือรหัสอะไหล่');
      const part = partRes.rows[0];
      const newQty = part.stock_qty + 1;
      const refDoc = await nextStockReceiveRef(client);
      await client.query(`UPDATE spare_parts SET stock_qty = $2, updated_at = now() WHERE id = $1`, [
        part.id,
        newQty,
      ]);
      const mvRes = await client.query<MovementDbRow>(
        `INSERT INTO stock_movements (
           part_id, part_name, movement_type, quantity_change, balance_after,
           ref_doc, actor_id, actor_name
         )
         VALUES ($1, $2, 'receive', 1, $3, $4, $5, $6)
         RETURNING id, occurred_at, part_name, movement_type::text AS movement_type,
                   quantity_change, balance_after, ref_doc, actor_name`,
        [part.id, part.name, newQty, refDoc, user.id, user.fullName]
      );
      await audit(client, user, 'stock.receive', 'spare_part', part.code, {
        mode: 'single',
        qty: 1,
        refDoc,
        balanceAfter: newQty,
      });
      return {
        part: mapSparePartRow({ ...part, stock_qty: newQty }),
        movement: mapMovementRow(mvRes.rows[0]),
      };
    });

    revalidateStock();
    return { ok: true as const, ...result };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกรับเข้าไม่สำเร็จ') };
  }
}

export async function receiveStockBatch(payload: { barcode: string; qty: number; refDoc?: string }) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const code = payload.barcode.trim();
    const qty = Math.floor(Number(payload.qty));
    if (!code) return { ok: false as const, error: 'กรุณาระบุบาร์โค้ดหรือรหัสอะไหล่' };
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false as const, error: 'จำนวนต้องมากกว่า 0' };
    const refDoc = (payload.refDoc ?? '').trim() || null;

    const result = await withTransaction(async (client) => {
      const partRes = await client.query<SparePartDbRow>(
        `SELECT p.id, p.code, p.barcode, p.name, p.unit, p.cost_per_unit, p.reorder_point,
                p.stock_qty, m.name AS category_name, p.image_url, p.erp_material_code,
                p.supplier_name, p.storage_location, p.is_external_purchase, p.price_mode,
                p.vat_rate, p.cost_incl_vat
         FROM spare_parts p
         LEFT JOIN master_data m ON m.id = p.category_id
         WHERE (p.barcode = $1 OR p.code = $1) AND p.is_active
         LIMIT 1
         FOR UPDATE OF p`,
        [code]
      );
      if (partRes.rowCount === 0) throw new Error('ไม่พบบาร์โค้ดหรือรหัสอะไหล่');
      const part = partRes.rows[0];
      const newQty = part.stock_qty + qty;
      const finalRefDoc = refDoc ?? (await nextStockReceiveRef(client));
      await client.query(`UPDATE spare_parts SET stock_qty = $2, updated_at = now() WHERE id = $1`, [
        part.id,
        newQty,
      ]);
      const mvRes = await client.query<MovementDbRow>(
        `INSERT INTO stock_movements (
           part_id, part_name, movement_type, quantity_change, balance_after,
           ref_doc, actor_id, actor_name
         )
         VALUES ($1, $2, 'receive', $3, $4, $5, $6, $7)
         RETURNING id, occurred_at, part_name, movement_type::text AS movement_type,
                   quantity_change, balance_after, ref_doc, actor_name`,
        [part.id, part.name, qty, newQty, finalRefDoc, user.id, user.fullName]
      );
      await audit(client, user, 'stock.receive', 'spare_part', part.code, {
        mode: 'batch',
        qty,
        refDoc: finalRefDoc,
        balanceAfter: newQty,
      });
      return {
        part: mapSparePartRow({ ...part, stock_qty: newQty }),
        movement: mapMovementRow(mvRes.rows[0]),
      };
    });

    revalidateStock();
    return { ok: true as const, ...result };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกรับเข้าเป็นชุดไม่สำเร็จ') };
  }
}

async function nextSparePartCode(client: PoolClient) {
  await client.query(`SELECT pg_advisory_xact_lock(hashtext('spare_part_code')::bigint)`);
  const res = await client.query<{ max_seq: number }>(
    `SELECT COALESCE(MAX(SUBSTRING(code FROM 4)::int), 0)::int AS max_seq
     FROM spare_parts
     WHERE code ~ '^SP-[0-9]+$'`
  );
  return `SP-${String(Number(res.rows[0]?.max_seq ?? 0) + 1).padStart(5, '0')}`;
}

export async function createSparePart(payload: {
  code?: string;
  barcode?: string;
  erpMaterialCode?: string;
  name: string;
  unit: string;
  costInput: number;
  priceMode: SparePartPriceMode;
  vatRate?: number | string | null;
  reorderPoint: number;
  stockQty: number;
  supplierName?: string;
  storageLocation?: string;
  isExternalPurchase?: boolean;
  categoryId?: string;
  image?: File | null;
}) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    let code = (payload.code ?? '').trim();
    const name = payload.name.trim();
    const unit = payload.unit.trim();
    const barcode = (payload.barcode ?? '').trim() || null;
    const erpMaterialCode = (payload.erpMaterialCode ?? '').trim() || null;
    const supplierName = (payload.supplierName ?? '').trim() || null;
    const storageLocation = (payload.storageLocation ?? '').trim() || DEFAULT_STORAGE_LOCATION;
    const isExternalPurchase = Boolean(payload.isExternalPurchase);
    const costInput = Number(payload.costInput);
    const reorderPoint = Math.floor(Number(payload.reorderPoint));
    const stockQty = Math.floor(Number(payload.stockQty));
    const priceMode = payload.priceMode;
    const imageFile = isFileEntry(payload.image) ? payload.image : null;

    if (!name || !unit) {
      return { ok: false as const, error: 'กรุณากรอกชื่ออะไหล่และหน่วยนับ' };
    }
    if (priceMode !== 'excl' && priceMode !== 'incl') {
      return { ok: false as const, error: 'รูปแบบราคาไม่ถูกต้อง' };
    }
    if (!Number.isFinite(costInput) || costInput < 0) {
      return { ok: false as const, error: 'ราคาต้นทุนต่อหน่วยไม่ถูกต้อง' };
    }
    let vatRate: number | null = null;
    if (
      payload.vatRate !== null &&
      payload.vatRate !== undefined &&
      String(payload.vatRate).trim() !== ''
    ) {
      vatRate = Number(payload.vatRate);
      if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
        return { ok: false as const, error: 'VAT ต้องอยู่ระหว่าง 0 ถึง 100' };
      }
    }
    if (!Number.isFinite(reorderPoint) || reorderPoint < 0) {
      return { ok: false as const, error: 'จุดสั่งซื้อไม่ถูกต้อง' };
    }
    if (!Number.isFinite(stockQty) || stockQty < 0) {
      return { ok: false as const, error: 'จำนวนคงเหลือไม่ถูกต้อง' };
    }

    const cost = calculatePartCost({ costInput, priceMode, vatRate });

    const result = await withTransaction(async (client) => {
      let categoryId: number | null = null;
      let categoryName = '';
      const categoryIdRaw = (payload.categoryId ?? '').trim();
      if (categoryIdRaw) {
        categoryId = Number(categoryIdRaw);
        if (!Number.isInteger(categoryId)) throw new Error('หมวดอะไหล่ไม่ถูกต้อง');
        const catRes = await client.query<{ name: string }>(
          `SELECT name FROM master_data WHERE id = $1 AND group_code = 'part_category' AND is_active LIMIT 1`,
          [categoryId]
        );
        if (catRes.rowCount === 0) throw new Error('ไม่พบหมวดอะไหล่ที่เลือก');
        categoryName = catRes.rows[0].name;
      }

      if (!code) code = await nextSparePartCode(client);

      const dupRes = await client.query<{ code: string; barcode: string | null }>(
        `SELECT code, barcode FROM spare_parts
         WHERE code = $1 OR ($2::text IS NOT NULL AND barcode = $2)
         LIMIT 1`,
        [code, barcode]
      );
      if ((dupRes.rowCount ?? 0) > 0) {
        const dup = dupRes.rows[0];
        throw new Error(dup.code === code ? 'รหัสอะไหล่นี้มีอยู่แล้ว' : 'บาร์โค้ดนี้มีอยู่แล้ว');
      }

      const savedImage = imageFile ? await saveImageFile(imageFile, 'spare-parts') : null;

      const inserted = await client.query<{ id: number }>(
        `INSERT INTO spare_parts (
           code, barcode, name, unit, cost_per_unit, cost_incl_vat, price_mode, vat_rate,
           reorder_point, stock_qty, category_id, erp_material_code, supplier_name,
           storage_location, is_external_purchase, image_url
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING id`,
        [
          code,
          barcode,
          name,
          unit,
          cost.costPerUnit,
          cost.costInclVat,
          priceMode,
          vatRate,
          reorderPoint,
          stockQty,
          categoryId,
          erpMaterialCode,
          supplierName,
          storageLocation,
          isExternalPurchase,
          savedImage?.filePath ?? null,
        ]
      );
      const partId = inserted.rows[0].id;

      let movement: StockMovement | null = null;
      if (stockQty > 0) {
        const mvRes = await client.query<MovementDbRow>(
          `INSERT INTO stock_movements (
             part_id, part_name, movement_type, quantity_change, balance_after,
             ref_doc, actor_id, actor_name, note
           )
           VALUES ($1, $2, 'receive', $3, $3, 'OPENING', $4, $5, 'ยอดยกเข้าครั้งแรก')
           RETURNING id, occurred_at, part_name, movement_type::text AS movement_type,
                     quantity_change, balance_after, ref_doc, actor_name`,
          [partId, name, stockQty, user.id, user.fullName]
        );
        movement = mapMovementRow(mvRes.rows[0]);
      }

      await audit(client, user, 'spare_part.create', 'spare_part', code, {
        barcode,
        name,
        unit,
        costPerUnit: cost.costPerUnit,
        costInclVat: cost.costInclVat,
        priceMode,
        vatRate,
        stockQty,
        categoryId,
        erpMaterialCode,
        supplierName,
        storageLocation,
        isExternalPurchase,
        imageUrl: savedImage?.filePath ?? null,
      });

      return {
        item: mapSparePartRow({
          id: partId,
          code,
          barcode,
          name,
          unit,
          cost_per_unit: cost.costPerUnit,
          cost_incl_vat: cost.costInclVat,
          price_mode: priceMode,
          vat_rate: vatRate,
          reorder_point: reorderPoint,
          stock_qty: stockQty,
          category_name: categoryName,
          image_url: savedImage?.filePath ?? null,
          erp_material_code: erpMaterialCode,
          supplier_name: supplierName,
          storage_location: storageLocation,
          is_external_purchase: isExternalPurchase,
        }),
        movement,
      };
    });

    revalidateStock();
    return { ok: true as const, ...result };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'เพิ่มสินค้าไม่สำเร็จ') };
  }
}

// ----------------------------------------------------------------------
// Settings: master data / assets / PM plans
// ----------------------------------------------------------------------

export async function createMasterData(payload: {
  group: string;
  code: string;
  name: string;
  parentId?: string;
  parentCode?: string;
  order?: number;
}): Promise<ActionResult<{ item: MasterDataItem }>> {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const groupCode = MASTER_GROUP_FROM_THAI[payload.group];
    if (!groupCode) return { ok: false, error: 'หมวดไม่ถูกต้อง' };
    const code = payload.code.trim();
    const name = payload.name.trim();
    if (!code || !name) return { ok: false, error: 'กรุณากรอกรหัสและชื่อ' };

    let parentId: number | null = null;
    let parentCode = '-';
    const parentIdRaw = (payload.parentId ?? '').trim();
    const parentCodeRaw = (payload.parentCode ?? '').trim();
    if (parentIdRaw && parentIdRaw !== '-') {
      const parentRes = await query<{ id: number; code: string }>(
        `SELECT id, code FROM master_data WHERE id = $1 AND group_code = $2 LIMIT 1`,
        [Number(parentIdRaw), groupCode]
      );
      if (parentRes.rowCount === 0) return { ok: false, error: 'ไม่พบรหัสแม่ที่เลือก' };
      parentId = parentRes.rows[0].id;
      parentCode = parentRes.rows[0].code;
    } else if (parentCodeRaw && parentCodeRaw !== '-') {
      const parentRes = await query<{ id: number; code: string }>(
        `SELECT id, code FROM master_data WHERE group_code = $1 AND code = $2 LIMIT 1`,
        [groupCode, parentCodeRaw]
      );
      if (parentRes.rowCount === 0) return { ok: false, error: `ไม่พบรหัสแม่ ${parentCodeRaw}` };
      parentId = parentRes.rows[0].id;
      parentCode = parentRes.rows[0].code;
    }

    const order = Number.isFinite(Number(payload.order)) ? Number(payload.order) : 0;
    const res = await query<{ id: number }>(
      `INSERT INTO master_data (group_code, code, name, parent_id, sort_order)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (group_code, code) DO NOTHING
       RETURNING id`,
      [groupCode, code, name, parentId, order]
    );
    if (res.rowCount === 0) return { ok: false, error: 'รหัสนี้มีอยู่ในหมวดแล้ว' };

    const item: MasterDataItem = {
      id: String(res.rows[0].id),
      group: (MASTER_GROUP_TO_THAI[groupCode] ?? payload.group) as MasterDataItem['group'],
      code,
      name,
      parentCode,
      order,
    };
    await audit(null, user, 'master_data.create', 'master_data', code, { groupCode, name, parentCode });
    revalidateSettings();
    return { ok: true, item };
  } catch (err) {
    return { ok: false, error: errText(err, 'บันทึกข้อมูลกลางไม่สำเร็จ') };
  }
}

export async function createAsset(payload: {
  code: string;
  name: string;
  model?: string;
  serial?: string;
  location?: string;
  zone?: string;
  locationId?: string;
  zoneId?: string;
  warrantyEnd?: string;
}): Promise<ActionResult<{ item: SettingsAsset }>> {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false, error: actor.error };
    const user = actor.user;

    const code = payload.code.trim();
    const name = payload.name.trim();
    if (!code || !name) return { ok: false, error: 'กรุณากรอกรหัสทรัพย์สินและชื่ออุปกรณ์' };

    let locationId: number | null = null;
    let locationName = '';
    const locIdRaw = (payload.locationId ?? '').trim();
    const locText = (payload.location ?? '').trim();
    if (locIdRaw) {
      const locRes = await query<{ id: number; name: string }>(
        `SELECT id, name FROM master_data WHERE id = $1 AND group_code = 'location' AND is_active LIMIT 1`,
        [Number(locIdRaw)]
      );
      if (locRes.rowCount === 0) return { ok: false, error: 'ไม่พบสถานที่ที่เลือก' };
      locationId = locRes.rows[0].id;
      locationName = locRes.rows[0].name;
    } else if (locText) {
      const existingLoc = await query<{ id: number; name: string }>(
        `SELECT id, name FROM master_data
         WHERE group_code = 'location' AND name = $1 AND is_active
         ORDER BY id LIMIT 1`,
        [locText]
      );
      if (existingLoc.rows.length > 0) {
        locationId = existingLoc.rows[0].id;
        locationName = existingLoc.rows[0].name;
      } else {
        const newLoc = await query<{ id: number; name: string }>(
          `INSERT INTO master_data (group_code, code, name, sort_order)
           VALUES ('location', $1, $2, 0)
           ON CONFLICT (group_code, code) DO UPDATE SET name = EXCLUDED.name
           RETURNING id, name`,
          [locText.slice(0, 50), locText]
        );
        locationId = newLoc.rows[0].id;
        locationName = newLoc.rows[0].name;
      }
    }

    let zoneId: number | null = null;
    let zoneName = '';
    const zoneIdRaw = (payload.zoneId ?? '').trim();
    const zoneText = (payload.zone ?? '').trim();
    if (zoneIdRaw) {
      const zoneRes = await query<{ id: number; name: string }>(
        `SELECT id, name FROM master_data WHERE id = $1 AND group_code = 'zone' AND is_active LIMIT 1`,
        [Number(zoneIdRaw)]
      );
      if (zoneRes.rowCount === 0) return { ok: false, error: 'ไม่พบโซนที่เลือก' };
      zoneId = zoneRes.rows[0].id;
      zoneName = zoneRes.rows[0].name;
    } else if (zoneText) {
      const existingZone = await query<{ id: number; name: string }>(
        `SELECT id, name FROM master_data
         WHERE group_code = 'zone' AND name = $1 AND is_active
         ORDER BY id LIMIT 1`,
        [zoneText]
      );
      if (existingZone.rows.length > 0) {
        zoneId = existingZone.rows[0].id;
        zoneName = existingZone.rows[0].name;
      } else {
        const newZone = await query<{ id: number; name: string }>(
          `INSERT INTO master_data (group_code, code, name, sort_order)
           VALUES ('zone', $1, $2, 0)
           ON CONFLICT (group_code, code) DO UPDATE SET name = EXCLUDED.name
           RETURNING id, name`,
          [zoneText.slice(0, 50), zoneText]
        );
        zoneId = newZone.rows[0].id;
        zoneName = newZone.rows[0].name;
      }
    }

    const warrantyEnd = (payload.warrantyEnd ?? '').trim();
    if (warrantyEnd && !/^\d{4}-\d{2}-\d{2}$/.test(warrantyEnd)) {
      return { ok: false, error: 'วันที่สิ้นสุดประกันไม่ถูกต้อง' };
    }

    const res = await query<{ id: number }>(
      `INSERT INTO assets (asset_code, name, model, serial_no, location_id, zone_id, warranty_end)
       VALUES ($1, $2, NULLIF($3, ''), NULLIF($4, ''), $5, $6, NULLIF($7, '')::date)
       ON CONFLICT (asset_code) DO NOTHING
       RETURNING id`,
      [
        code,
        name,
        (payload.model ?? '').trim(),
        (payload.serial ?? '').trim(),
        locationId,
        zoneId,
        warrantyEnd,
      ]
    );
    if (res.rowCount === 0) return { ok: false, error: 'รหัสทรัพย์สินนี้มีอยู่แล้ว' };

    const item: SettingsAsset = {
      id: String(res.rows[0].id),
      code,
      name,
      model: (payload.model ?? '').trim(),
      serial: (payload.serial ?? '').trim(),
      location: locationName,
      zone: zoneName,
      warrantyEnd,
    };
    await audit(null, user, 'asset.create', 'asset', code, {
      locationId,
      zoneId,
      model: item.model || null,
      serial: item.serial || null,
    });
    revalidateSettings();
    return { ok: true, item };
  } catch (err) {
    return { ok: false, error: errText(err, 'บันทึกอุปกรณ์ไม่สำเร็จ') };
  }
}

export async function createPmPlan(payload: {
  assetId: string;
  name: string;
  frequency: number;
  nextDue?: string;
  checklist?: string;
}): Promise<ActionResult<{ item: SettingsPmPlan }>> {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false, error: actor.error };
    const user = actor.user;

    if (!payload.assetId) return { ok: false, error: 'กรุณาเลือกอุปกรณ์' };
    const name = payload.name.trim();
    if (!name) return { ok: false, error: 'กรุณากรอกชื่อแผน' };
    const frequency = Math.floor(Number(payload.frequency));
    if (!Number.isFinite(frequency) || frequency <= 0) {
      return { ok: false, error: 'ความถี่ต้องมากกว่า 0 วัน' };
    }
    const assetRes = await query<{ id: number; asset_code: string; name: string }>(
      `SELECT id, asset_code, name FROM assets WHERE id = $1 LIMIT 1`,
      [Number(payload.assetId)]
    );
    if (assetRes.rowCount === 0) return { ok: false, error: 'ไม่พบอุปกรณ์ที่เลือก' };
    const asset = assetRes.rows[0];
    const nextDue = (payload.nextDue ?? '').trim();
    const checklist = (payload.checklist ?? '').trim();
    const res = await query<{ id: number; next_due_text: string | null }>(
      `INSERT INTO pm_plans (asset_id, plan_name, frequency_days, next_due, checklist, created_by)
       VALUES ($1, $2, $3, NULLIF($4, '')::date, NULLIF($5, ''), $6)
       RETURNING id, to_char(next_due, 'YYYY-MM-DD') AS next_due_text`,
      [asset.id, name, frequency, nextDue, checklist, user.id]
    );
    const item: SettingsPmPlan = {
      id: String(res.rows[0].id),
      asset: `${asset.asset_code} · ${asset.name}`,
      name,
      frequency,
      nextDue: res.rows[0].next_due_text ?? '',
      checklist,
    };
    await audit(null, user, 'pm_plan.create', 'pm_plan', item.id, { assetCode: asset.asset_code, name, frequency });
    revalidateSettings();
    return { ok: true, item };
  } catch (err) {
    return { ok: false, error: errText(err, 'บันทึกแผน PM ไม่สำเร็จ') };
  }
}

export async function generateDuePmTickets() {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const created = await withTransaction(async (client) => {
      const plansRes = await client.query<{
        id: number;
        asset_id: number;
        plan_name: string;
        frequency_days: number;
        next_due: Date;
        checklist: string | null;
        asset_code: string;
        asset_name: string;
        zone_id: number | null;
        location_name: string | null;
      }>(
        `SELECT p.id, p.asset_id, p.plan_name, p.frequency_days, p.next_due, p.checklist,
                a.asset_code, a.name AS asset_name, a.zone_id, loc.name AS location_name
         FROM pm_plans p
         JOIN assets a ON a.id = p.asset_id
         LEFT JOIN master_data loc ON loc.id = a.location_id
         WHERE p.is_active AND p.next_due IS NOT NULL AND p.next_due <= CURRENT_DATE
         ORDER BY p.id
         FOR UPDATE OF p`
      );

      const catRes = await client.query<{ id: number; code: string; name: string }>(
        `SELECT id, code, name FROM master_data
         WHERE group_code = 'job_category' AND is_active
         ORDER BY CASE WHEN code = 'JOB-PM-ASRS' THEN 0 ELSE 1 END, sort_order, code
         LIMIT 1`
      );
      if (catRes.rowCount === 0) throw new Error('ไม่พบประเภทงานสำหรับใบงาน PM');
      const category = catRes.rows[0];

      let sectionId = user.sectionId;
      if (sectionId === null) {
        const secRes = await client.query<{ id: number }>(
          `SELECT id FROM master_data WHERE group_code = 'section' AND is_active ORDER BY sort_order, code LIMIT 1`
        );
        sectionId = secRes.rows[0]?.id ?? null;
      }

      const queueRes = await client.query<{ next_queue: number }>(
        `SELECT COALESCE(MAX(queue_no), 0)::int + 1 AS next_queue
         FROM tickets
         WHERE status NOT IN ('closed', 'cancelled')`
      );
      let nextQueue = Number(queueRes.rows[0]?.next_queue ?? 1);

      const out: {
        ticketNo: string;
        planId: string;
        planName: string;
        asset: string;
        nextDue: string;
      }[] = [];

      for (const plan of plansRes.rows) {
        const ticketNo = await nextTicketNo(client);
        const issue = `งาน PM ตามแผน: ${plan.plan_name}${plan.checklist ? ` — ${plan.checklist}` : ''}`;
        const categoryShort = CATEGORY_SHORT_BY_CODE[category.code] ?? category.name.slice(0, 2);

        const inserted = await client.query<{ id: number }>(
          `INSERT INTO tickets (
             ticket_no, queue_no, reporter_id, reporter_name, reporter_dept, reporter_phone,
             section_id, category_id, category_short, issue, device_name, location,
             zone_id, asset_id, asset_code, urgency, status, source, pm_plan_id, created_by
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'normal', 'waiting', 'pm', $16, $3)
           RETURNING id`,
          [
            ticketNo,
            nextQueue,
            user.id,
            user.fullName,
            user.department,
            user.phone,
            sectionId,
            category.id,
            categoryShort,
            issue,
            plan.asset_name,
            plan.location_name,
            plan.zone_id,
            plan.asset_id,
            plan.asset_code,
            plan.id,
          ]
        );
        nextQueue += 1;

        await client.query(
          `INSERT INTO ticket_status_history (ticket_id, from_status, to_status, changed_by, changed_by_name, note)
           VALUES ($1, NULL, 'waiting', $2, $3, $4)`,
          [inserted.rows[0].id, user.id, user.fullName, `สร้างจากแผน PM #${plan.id}`]
        );

        const updRes = await client.query<{ next_due_text: string }>(
          `UPDATE pm_plans p
           SET next_due = (
                 SELECT gs::date
                 FROM generate_series(
                   p.next_due::timestamp,
                   (CURRENT_DATE + p.frequency_days + 1)::timestamp,
                   make_interval(days => p.frequency_days)
                 ) AS gs
                 WHERE gs::date > CURRENT_DATE
                 ORDER BY gs
                 LIMIT 1
               ),
               updated_at = now()
           WHERE p.id = $1
           RETURNING to_char(next_due, 'YYYY-MM-DD') AS next_due_text`,
          [plan.id]
        );

        out.push({
          ticketNo,
          planId: String(plan.id),
          planName: plan.plan_name,
          asset: `${plan.asset_code} · ${plan.asset_name}`,
          nextDue: updRes.rows[0]?.next_due_text ?? '',
        });
      }

      if (out.length > 0) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, type, ref_type)
           VALUES (NULL, 'สร้างใบงาน PM อัตโนมัติ', $1, 'pm_generated', 'ticket')`,
          [`สร้างใบงาน PM ${out.length} ใบงาน: ${out.map((o) => o.ticketNo).join(', ')}`]
        );
        await audit(client, user, 'pm.generate_tickets', 'pm_plan', null, {
          count: out.length,
          ticketNos: out.map((o) => o.ticketNo),
        });
      }

      return out;
    });

    revalidateTickets();
    revalidateSettings();
    revalidatePath('/dashboard/maintenance-control/settings');
    return { ok: true as const, created, count: created.length };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'สร้างใบงาน PM ไม่สำเร็จ') };
  }
}

export async function saveManpowerSettings(payload: { techCount: number; asrsCount: number }) {
  try {
    const actor = await requireActor(['supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;
    const techCount = Math.floor(Number(payload.techCount));
    const asrsCount = Math.floor(Number(payload.asrsCount));
    if (!Number.isFinite(techCount) || techCount < 1 || techCount > 99) {
      return { ok: false as const, error: 'จำนวนกำลังพลเทคนิคซ่อมบำรุงไม่ถูกต้อง' };
    }
    if (!Number.isFinite(asrsCount) || asrsCount < 1 || asrsCount > 99) {
      return { ok: false as const, error: 'จำนวนกำลังพล Support ASRS ไม่ถูกต้อง' };
    }
    await query(
      `INSERT INTO app_settings (key, value, description, updated_by, updated_at)
       VALUES ('manpower', $1::jsonb, 'จำนวนกำลังพลสำหรับคำนวณรายงาน', $2, now())
       ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [JSON.stringify({ techCount, asrsCount }), user.id]
    );
    await audit(null, user, 'settings.manpower_update', 'app_settings', 'manpower', {
      techCount,
      asrsCount,
    });
    revalidatePath('/dashboard/maintenance-control/realtime-report');
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกกำลังพลไม่สำเร็จ') };
  }
}

export async function saveLineReportSnapshot(payload: {
  content: string;
  periodType: string;
  periodFrom?: string;
  periodTo?: string;
  section?: string;
  filters?: Record<string, unknown>;
}) {
  try {
    const actor = await requireActor();
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const content = payload.content.trim();
    if (!content) return { ok: false as const, error: 'ข้อความรายงานว่างเปล่า' };
    if (content.length > 50000) return { ok: false as const, error: 'ข้อความรายงานยาวเกินกำหนด' };

    let sectionId: number | null = null;
    const section = (payload.section ?? '').trim();
    if (section === 'maint' || section === 'asrs') {
      const code = section === 'maint' ? 'SEC-MAINT' : 'SEC-ASRS';
      const secRes = await query<{ id: number }>(
        `SELECT id FROM master_data WHERE group_code = 'section' AND code = $1 LIMIT 1`,
        [code]
      );
      sectionId = secRes.rows[0] ? Number(secRes.rows[0].id) : null;
    }

    const from = /^\d{4}-\d{2}-\d{2}$/.test(payload.periodFrom ?? '') ? payload.periodFrom : null;
    const to = /^\d{4}-\d{2}-\d{2}$/.test(payload.periodTo ?? '') ? payload.periodTo : null;

    const res = await query<{ id: number }>(
      `INSERT INTO report_snapshots (
         report_type, period_type, period_from, period_to, section_id, filters, content, generated_by
       )
       VALUES ('line_summary', $1, $2::date, $3::date, $4, $5::jsonb, $6, $7)
       RETURNING id`,
      [
        payload.periodType || null,
        from,
        to,
        sectionId,
        JSON.stringify(payload.filters ?? {}),
        content,
        actor.user.id,
      ]
    );
    await audit(null, actor.user, 'report_snapshot.create', 'report_snapshot', res.rows[0].id, {
      reportType: 'line_summary',
      periodType: payload.periodType,
    });
    revalidatePath('/dashboard/maintenance-control/realtime-report');
    return { ok: true as const, snapshotId: String(res.rows[0].id) };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกข้อความรายงานไม่สำเร็จ') };
  }
}

// ----------------------------------------------------------------------
// Backup / NAS tokens
// ----------------------------------------------------------------------

export async function createNasToken(name: string) {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const trimmed = name.trim();
    if (!trimmed) return { ok: false as const, error: 'กรุณาระบุชื่อ Token' };
    const plaintext = `nas_${crypto.randomBytes(24).toString('hex')}`;
    const tokenHash = crypto.createHash('sha256').update(plaintext).digest('hex');
    const maskedToken = `nas_${plaintext.slice(4, 10)}••••••••`;
    const res = await query<{ id: number; created_at: Date }>(
      `INSERT INTO nas_tokens (name, token_hash, masked_token, status, created_by)
       VALUES ($1, $2, $3, 'active', $4)
       RETURNING id, created_at`,
      [trimmed, tokenHash, maskedToken, user.id]
    );
    const item: NasTokenItem = {
      id: String(res.rows[0].id),
      name: trimmed,
      maskedToken,
      createdAt: formatBuddhistFull(res.rows[0].created_at) ?? '',
      lastUsed: 'ยังไม่เคยใช้งาน',
      status: 'ใช้งานอยู่',
    };
    await audit(null, user, 'nas_token.create', 'nas_token', item.id, { name: trimmed });
    revalidatePath('/dashboard/maintenance-control/backup');
    return { ok: true as const, item, plaintextToken: plaintext };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'สร้าง Token ไม่สำเร็จ') };
  }
}

export async function revokeNasToken(tokenId: string) {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const existing = await query<{ id: number; status: string }>(
      `SELECT id, status::text AS status FROM nas_tokens WHERE id = $1 LIMIT 1`,
      [Number(tokenId)]
    );
    if (existing.rowCount === 0) return { ok: false as const, error: 'ไม่พบ Token' };
    if (existing.rows[0].status === 'active') {
      await query(
        `UPDATE nas_tokens SET status = 'revoked', revoked_at = now() WHERE id = $1`,
        [existing.rows[0].id]
      );
      await audit(null, user, 'nas_token.revoke', 'nas_token', existing.rows[0].id, {});
    }
    revalidatePath('/dashboard/maintenance-control/backup');
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'ยกเลิก Token ไม่สำเร็จ') };
  }
}

export async function refreshNasTokens() {
  try {
    const actor = await requireActor(['admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const items = await getNasTokens();
    return { ok: true as const, items };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'ตรวจสอบสถานะ Token ไม่สำเร็จ') };
  }
}

// ----------------------------------------------------------------------
// Notifications
// ----------------------------------------------------------------------

export async function getMyNotifications(): Promise<NotificationItem[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  return getNotificationsForUser(user.id);
}

export async function markNotificationRead(notificationId: string) {
  try {
    const actor = await requireActor();
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const id = Number(notificationId);
    if (!Number.isInteger(id)) return { ok: false as const, error: 'การแจ้งเตือนไม่ถูกต้อง' };
    await query(
      `UPDATE notifications
       SET read_at = now()
       WHERE id = $1 AND read_at IS NULL AND (user_id = $2 OR user_id IS NULL)`,
      [id, actor.user.id]
    );
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'อัปเดตการแจ้งเตือนไม่สำเร็จ') };
  }
}

export async function markAllNotificationsRead() {
  try {
    const actor = await requireActor();
    if ('error' in actor) return { ok: false as const, error: actor.error };
    await query(
      `UPDATE notifications
       SET read_at = now()
       WHERE read_at IS NULL AND (user_id = $1 OR user_id IS NULL)`,
      [actor.user.id]
    );
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'อัปเดตการแจ้งเตือนไม่สำเร็จ') };
  }
}

// ----------------------------------------------------------------------
// Branch issue / transfer / returns / stock report
// ----------------------------------------------------------------------

function parseItemsPayload(raw: string) {
  if (!raw) throw new Error('กรุณาเพิ่มรายการอะไหล่');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('รายการอะไหล่ไม่ถูกต้อง');
  }
  if (!Array.isArray(parsed)) throw new Error('รายการอะไหล่ไม่ถูกต้อง');
  const items: { partId: number; qty: number }[] = [];
  for (const entry of parsed) {
    const partId = Number((entry as { partId?: unknown })?.partId);
    const qty = Math.floor(Number((entry as { qty?: unknown })?.qty));
    if (!Number.isInteger(partId) || partId <= 0) throw new Error('รหัสอะไหล่ในรายการไม่ถูกต้อง');
    if (!Number.isFinite(qty) || qty <= 0) throw new Error('จำนวนอะไหล่ต้องมากกว่า 0');
    items.push({ partId, qty });
  }
  if (items.length === 0) throw new Error('กรุณาเพิ่มรายการอะไหล่');
  return items;
}

export async function fetchStockReport(filters: StockReportFilters): Promise<StockReportData> {
  const actor = await requireActor();
  if ('error' in actor) throw new Error(actor.error);
  return queryStockReport(filters);
}

export async function createStockTransfer(formData: FormData) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const modeRaw = formString(formData, 'mode');
    if (!['branch', 'loan', 'assembly'].includes(modeRaw)) {
      return { ok: false as const, error: 'ประเภทยืม/เบิกไม่ถูกต้อง' };
    }
    const mode = modeRaw as 'branch' | 'loan' | 'assembly';

    const sourceBranchName = formString(formData, 'sourceBranchName');
    if (!isKnownBranch(sourceBranchName)) {
      return { ok: false as const, error: 'กรุณาเลือกสาขาต้นทาง' };
    }

    let destBranchName = 'งานประกอบภายใน';
    if (mode !== 'assembly') {
      destBranchName = formString(formData, 'destBranchName');
      if (!isKnownBranch(destBranchName)) {
        return {
          ok: false as const,
          error:
            mode === 'loan'
              ? 'กรุณาเลือกสถานที่/สาขาที่นำไปทดสอบ'
              : 'กรุณาเลือกสาขาปลายทาง',
        };
      }
    }

    const sourceAddress = formString(formData, 'sourceAddress') || null;
    const transferAt = parseLocalDateTime(formString(formData, 'transferAt'));
    const senderName = formString(formData, 'senderName') || null;
    const receiverName = formString(formData, 'receiverName') || null;
    const note = formString(formData, 'note') || null;

    const rawItems = parseItemsPayload(formString(formData, 'items'));
    const merged = new Map<number, number>();
    for (const item of rawItems) {
      merged.set(item.partId, (merged.get(item.partId) ?? 0) + item.qty);
    }

    const evidenceFiles = formFiles(formData, 'evidence');
    if (evidenceFiles.length === 0) {
      return { ok: false as const, error: 'กรุณาแนบรูปหลักฐานการส่งออกอย่างน้อย 1 รูป' };
    }
    for (const file of evidenceFiles) validateImageFile(file);

    const signatureFiles = {
      keyer: formFile(formData, 'signatureKeyer'),
      sender: formFile(formData, 'signatureSender'),
      receiver: formFile(formData, 'signatureReceiver'),
    };
    for (const sig of Object.values(signatureFiles)) {
      if (sig) validateImageFile(sig);
    }

    const result = await withTransaction(async (client) => {
      const partIds = [...merged.keys()];
      const partsRes = await client.query<{
        id: number;
        code: string;
        name: string;
        barcode: string | null;
        unit: string;
        cost_per_unit: string;
        stock_qty: number;
      }>(
        `SELECT id, code, name, barcode, unit, cost_per_unit, stock_qty
         FROM spare_parts
         WHERE id = ANY($1::bigint[]) AND is_active
         FOR UPDATE`,
        [partIds]
      );
      const partMap = new Map(partsRes.rows.map((p) => [Number(p.id), p]));
      if (partMap.size !== partIds.length) throw new Error('ไม่พบอะไหล่บางรายการในสต๊อก');

      const lineItems = [];
      let totalQty = 0;
      let totalAmount = 0;
      for (const [partId, qty] of merged) {
        const part = partMap.get(partId);
        if (!part) throw new Error('ไม่พบอะไหล่ในรายการ');
        if (part.stock_qty < qty) {
          throw new Error(`สต๊อก ${part.code} ไม่เพียงพอ (คงเหลือ ${part.stock_qty})`);
        }
        const unitCost = Number(part.cost_per_unit);
        const amount = qty * unitCost;
        totalQty += qty;
        totalAmount += amount;
        lineItems.push({ part, qty, unitCost, amount });
      }

      const docNo = await nextTransferDocNo(client, 'BI');
      const docRes = await client.query<{ id: number }>(
        `INSERT INTO stock_transfer_docs (
           doc_no, mode, source_branch_id, source_branch_name, dest_branch_id, dest_branch_name,
           source_address, transfer_at, keyer_user_id, keyer_name, sender_name, receiver_name,
           note, status, total_qty, total_amount, created_by
         )
         VALUES ($1, $2::transfer_mode, NULL, $3, NULL, $4, $5, $6, $7, $8, $9, $10, $11, 'confirmed', $12, $13, $7)
         RETURNING id`,
        [
          docNo,
          mode,
          sourceBranchName,
          destBranchName,
          sourceAddress,
          transferAt,
          user.id,
          user.fullName,
          senderName,
          receiverName,
          note,
          totalQty,
          totalAmount,
        ]
      );
      const docId = docRes.rows[0].id;

      const sigKeyer = signatureFiles.keyer
        ? (await saveImageFile(signatureFiles.keyer, `transfers/${docNo}`)).filePath
        : null;
      const sigSender = signatureFiles.sender
        ? (await saveImageFile(signatureFiles.sender, `transfers/${docNo}`)).filePath
        : null;
      const sigReceiver = signatureFiles.receiver
        ? (await saveImageFile(signatureFiles.receiver, `transfers/${docNo}`)).filePath
        : null;
      if (sigKeyer || sigSender || sigReceiver) {
        await client.query(
          `UPDATE stock_transfer_docs
           SET signature_keyer_url = $2, signature_sender_url = $3, signature_receiver_url = $4
           WHERE id = $1`,
          [docId, sigKeyer, sigSender, sigReceiver]
        );
      }

      const movementType = TRANSFER_MOVEMENT_TYPE[mode];
      for (const line of lineItems) {
        await client.query(
          `INSERT INTO stock_transfer_items (
             doc_id, part_id, part_code, part_name, barcode, qty, unit, unit_cost, amount
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            docId,
            line.part.id,
            line.part.code,
            line.part.name,
            line.part.barcode,
            line.qty,
            line.part.unit,
            line.unitCost,
            line.amount,
          ]
        );

        const updRes = await client.query<{ stock_qty: number }>(
          `UPDATE spare_parts
           SET stock_qty = stock_qty - $2, updated_at = now()
           WHERE id = $1
           RETURNING stock_qty`,
          [line.part.id, line.qty]
        );
        const balanceAfter = updRes.rows[0]?.stock_qty ?? 0;
        if (balanceAfter < 0) throw new Error(`สต๊อก ${line.part.code} ไม่เพียงพอ`);

        await client.query(
          `INSERT INTO stock_movements (
             part_id, part_name, movement_type, quantity_change, balance_after,
             ref_doc, actor_id, actor_name, note, occurred_at
           )
           VALUES ($1, $2, $3::stock_movement_type, $4, $5, $6, $7, $8, $9, $10)`,
          [
            line.part.id,
            line.part.name,
            movementType,
            -line.qty,
            balanceAfter,
            docNo,
            user.id,
            user.fullName,
            `${sourceBranchName} → ${destBranchName}`,
            transferAt,
          ]
        );
      }

      for (const file of evidenceFiles) {
        const saved = await saveImageFile(file, `transfers/${docNo}`);
        await client.query(
          `INSERT INTO stock_transfer_evidence (
             doc_id, file_path, file_name, mime_type, size_bytes, captured_at, uploaded_by
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            docId,
            saved.filePath,
            saved.fileName,
            saved.mimeType,
            saved.sizeBytes,
            saved.capturedAt,
            user.id,
          ]
        );
      }

      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, ref_type, ref_id)
         VALUES (NULL, 'เบิกจ่ายอะไหล่', $1, 'stock_transfer', 'stock_transfer', $2)`,
        [`${docNo} · ${sourceBranchName} → ${destBranchName} (${totalQty} หน่วย)`, docId]
      );

      await audit(client, user, 'stock_transfer.create', 'stock_transfer', docNo, {
        mode,
        totalQty,
        totalAmount,
        itemCount: lineItems.length,
        evidenceCount: evidenceFiles.length,
      });

      return { docNo, totalQty, totalAmount };
    });

    revalidateStock();
    revalidatePath('/dashboard/maintenance-control/branch-issue');
    return { ok: true as const, ...result };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'ยืนยันเบิกจ่ายไม่สำเร็จ') };
  }
}

export async function createStockReturn(formData: FormData) {
  try {
    const actor = await requireActor(['technician', 'supervisor', 'admin']);
    if ('error' in actor) return { ok: false as const, error: actor.error };
    const user = actor.user;

    const returnType = formString(formData, 'returnType');
    if (!['loan_return', 'assembly_receive', 'cancel'].includes(returnType)) {
      return { ok: false as const, error: 'ประเภทการคืนไม่ถูกต้อง' };
    }
    const refDocNo = formString(formData, 'refDocNo');
    if (!refDocNo) return { ok: false as const, error: 'กรุณาเลือกเลขที่เอกสารอ้างอิง' };

    const returnedAt = parseLocalDateTime(formString(formData, 'returnedAt'));
    const note = formString(formData, 'note') || null;
    const rawItems = parseItemsPayload(formString(formData, 'items'));
    const merged = new Map<number, number>();
    for (const item of rawItems) {
      merged.set(item.partId, (merged.get(item.partId) ?? 0) + item.qty);
    }

    const result = await withTransaction(async (client) => {
      const docRes = await client.query<{
        id: number;
        doc_no: string;
        mode: 'branch' | 'loan' | 'assembly';
        status: string;
      }>(
        `SELECT id, doc_no, mode::text AS mode, status::text AS status
         FROM stock_transfer_docs
         WHERE doc_no = $1
         FOR UPDATE`,
        [refDocNo]
      );
      if (docRes.rowCount === 0) throw new Error('ไม่พบเอกสารอ้างอิง');
      const doc = docRes.rows[0];
      if (doc.status !== 'confirmed') throw new Error('เอกสารนี้ไม่อยู่ในสถานะที่ยืนยันแล้ว');

      if (returnType === 'loan_return' && doc.mode !== 'loan') {
        throw new Error('เอกสารนี้ไม่ใช่รายการยืมทดสอบ');
      }
      if (returnType === 'assembly_receive' && doc.mode !== 'assembly') {
        throw new Error('เอกสารนี้ไม่ใช่รายการนำไปประกอบ');
      }

      const docItemsRes = await client.query<{
        part_id: number | null;
        part_code: string;
        part_name: string;
        qty: number;
        unit: string;
      }>(
        `SELECT part_id, part_code, part_name, qty, unit
         FROM stock_transfer_items
         WHERE doc_id = $1`,
        [doc.id]
      );
      const docItems = new Map<number, (typeof docItemsRes.rows)[number]>();
      for (const item of docItemsRes.rows) {
        if (item.part_id !== null) docItems.set(Number(item.part_id), item);
      }

      const returnedRes = await client.query<{ part_id: number; returned_qty: number }>(
        `SELECT ri.part_id, COALESCE(SUM(ri.qty), 0)::int AS returned_qty
         FROM stock_return_items ri
         JOIN stock_returns r ON r.id = ri.return_id
         WHERE r.ref_doc_id = $1 AND ri.part_id IS NOT NULL
         GROUP BY ri.part_id`,
        [doc.id]
      );
      const returnedMap = new Map(
        returnedRes.rows.map((r) => [Number(r.part_id), Number(r.returned_qty)])
      );

      const lines: {
        partId: number;
        partCode: string;
        partName: string;
        unit: string;
        qty: number;
      }[] = [];

      for (const [partId, qty] of merged) {
        const docItem = docItems.get(partId);
        if (!docItem) throw new Error('มีรายการอะไหล่ที่ไม่อยู่ในเอกสารอ้างอิง');
        const alreadyReturned = returnedMap.get(partId) ?? 0;
        const remaining = docItem.qty - alreadyReturned;
        if (qty > remaining) {
          throw new Error(`จำนวนคืนของ ${docItem.part_code} เกินยอดคงค้าง (เหลือ ${remaining})`);
        }
        lines.push({
          partId,
          partCode: docItem.part_code,
          partName: docItem.part_name,
          unit: docItem.unit,
          qty,
        });
      }

      const prefix = returnType === 'cancel' ? 'CN' : 'RT';
      const returnDocNo = await nextReturnDocNo(client, prefix);
      const returnRes = await client.query<{ id: number }>(
        `INSERT INTO stock_returns (
           doc_no, ref_doc_id, ref_doc_no, return_type, returned_at, created_by, note
         )
         VALUES ($1, $2, $3, $4::return_type, $5, $6, $7)
         RETURNING id`,
        [returnDocNo, doc.id, doc.doc_no, returnType, returnedAt, user.id, note]
      );
      const returnId = returnRes.rows[0].id;

      const movementType = returnType === 'cancel' ? 'cancel_in' : 'return_in';
      let totalQty = 0;

      for (const line of lines) {
        await client.query(
          `INSERT INTO stock_return_items (
             return_id, part_id, part_code, part_name, qty, unit, note
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            returnId,
            line.partId,
            line.partCode,
            line.partName,
            line.qty,
            line.unit,
            returnType === 'cancel' ? 'ยกเลิกใบเบิก' : null,
          ]
        );

        const updRes = await client.query<{ stock_qty: number }>(
          `UPDATE spare_parts
           SET stock_qty = stock_qty + $2, updated_at = now()
           WHERE id = $1
           RETURNING stock_qty`,
          [line.partId, line.qty]
        );
        if (updRes.rowCount === 0) throw new Error(`ไม่พบอะไหล่ ${line.partCode} ในคลัง`);
        const balanceAfter = updRes.rows[0].stock_qty;
        totalQty += line.qty;

        await client.query(
          `INSERT INTO stock_movements (
             part_id, part_name, movement_type, quantity_change, balance_after,
             ref_doc, actor_id, actor_name, note, occurred_at
           )
           VALUES ($1, $2, $3::stock_movement_type, $4, $5, $6, $7, $8, $9, $10)`,
          [
            line.partId,
            line.partName,
            movementType,
            line.qty,
            balanceAfter,
            returnDocNo,
            user.id,
            user.fullName,
            `อ้างอิง ${doc.doc_no}`,
            returnedAt,
          ]
        );
      }

      if (returnType === 'cancel') {
        await client.query(
          `UPDATE stock_transfer_docs SET status = 'cancelled', updated_at = now() WHERE id = $1`,
          [doc.id]
        );
      }

      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, ref_type, ref_id)
         VALUES (NULL, 'บันทึกการคืน/รับกลับอะไหล่', $1, 'stock_return', 'stock_transfer', $2)`,
        [`${returnDocNo} · อ้างอิง ${doc.doc_no} (${totalQty} หน่วย)`, doc.id]
      );

      await audit(client, user, 'stock_return.create', 'stock_return', returnDocNo, {
        returnType,
        refDocNo: doc.doc_no,
        totalQty,
      });

      return { docNo: returnDocNo, refDocNo: doc.doc_no, totalQty };
    });

    revalidateStock();
    revalidatePath('/dashboard/maintenance-control/branch-issue');
    return { ok: true as const, ...result };
  } catch (err) {
    return { ok: false as const, error: errText(err, 'บันทึกการคืนไม่สำเร็จ') };
  }
}
