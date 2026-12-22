import type { RepairTicket } from '../types';

import { query } from '../db';
import { formatBuddhistFull, formatBuddhistShort, formatDurationText } from '../lib/format';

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

const URGENCY_TO_THAI: Record<string, 'ปกติ' | 'เร่งด่วน' | 'วิกฤต'> = {
  normal: 'ปกติ',
  urgent: 'เร่งด่วน',
  critical: 'วิกฤต',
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

export { URGENCY_TO_THAI };
