import type {
  BranchIssueInitialData,
  BranchTransferDocView,
  BranchTransferItemView,
  SparePartItem,
  StockMovement,
  StockReportData,
  StockReportFilters,
  StockReportRow,
} from '../types';

import { query } from '../db';
import { ALL_BRANCHES } from '../lib/branches';
import { formatBuddhistFull, formatBuddhistMinutes } from '../lib/format';

// ----------------------------------------------------------------------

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

// ----------------------------------------------------------------------
// Stock reports
// ----------------------------------------------------------------------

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
