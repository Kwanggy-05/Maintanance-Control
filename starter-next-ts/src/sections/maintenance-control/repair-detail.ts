export type RepairDetailFields = {
  inspection: string;
  action: string;
  rootCause: string;
  note: string;
};

export const EMPTY_REPAIR_DETAIL_FIELDS: RepairDetailFields = {
  inspection: '',
  action: '',
  rootCause: '',
  note: '',
};

export const formatRepairDetail = (fields: RepairDetailFields) =>
  [
    fields.inspection.trim() && `การตรวจสอบ: ${fields.inspection.trim()}`,
    fields.action.trim() && `การแก้ไข: ${fields.action.trim()}`,
    fields.rootCause.trim() && `สาเหตุที่ยืนยันแล้ว (Root Cause): ${fields.rootCause.trim()}`,
    fields.note.trim() && `หมายเหตุสาเหตุ: ${fields.note.trim()}`,
  ]
    .filter(Boolean)
    .join('\n');

/** What step 2 still needs before the technician may go on. */
export function missingRepairDetail(fields: RepairDetailFields) {
  const detail = !fields.inspection.trim() && !fields.action.trim();
  const rootCause = !fields.rootCause.trim();
  const labels = [
    detail && 'รายละเอียดการซ่อม (การตรวจสอบหรือการแก้ไข)',
    rootCause && 'สาเหตุที่ยืนยันแล้ว (Root Cause)',
  ].filter(Boolean);
  return {
    detail,
    rootCause,
    message: labels.length ? `กรุณากรอก${labels.join(' และ')} ก่อนไปขั้นตอนถัดไป` : null,
  };
}
