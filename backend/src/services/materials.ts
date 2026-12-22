import type { MaterialRequestItem } from '../types';

import { query } from '../db';
import { formatBuddhistMinutes } from '../lib/format';

// ----------------------------------------------------------------------

const MATERIAL_STATUS_TO_THAI: Record<string, MaterialRequestItem['status']> = {
  pending: 'รออนุมัติ',
  approved: 'อนุมัติแล้ว',
  erp_issued: 'เบิก ERP แล้ว',
  rejected: 'ปฏิเสธ',
};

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

export { MATERIAL_STATUS_TO_THAI };
