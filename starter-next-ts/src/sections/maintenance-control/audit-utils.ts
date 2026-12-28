// Thai names for the action codes the backend writes to the audit log.

const ACTION_LABELS: Record<string, string> = {
  'account.login': 'เข้าสู่ระบบ',
  'account.login_failed': 'เข้าสู่ระบบไม่สำเร็จ',
  'account.logout': 'ออกจากระบบ',
  'asset.create': 'เพิ่มอุปกรณ์',
  'master_data.create': 'เพิ่มข้อมูลกลาง',
  'material_request.approve': 'อนุมัติคำขอเบิก',
  'material_request.create': 'สร้างคำขอเบิก',
  'material_request.direct_issue': 'เบิกอะไหล่ในใบงาน',
  'material_request.issue': 'เบิก ERP / ตัดสต๊อก',
  'material_request.reject': 'ปฏิเสธคำขอเบิก',
  'nas_token.create': 'สร้างโทเคน NAS',
  'nas_token.revoke': 'ยกเลิกโทเคน NAS',
  'pm.generate_tickets': 'สร้างใบงาน PM',
  'pm_plan.create': 'เพิ่มแผน PM',
  'report_snapshot.create': 'บันทึกรายงาน',
  'settings.manpower_update': 'แก้ไขจำนวนกำลังคน',
  'spare_part.create': 'เพิ่มอะไหล่',
  'spare_part.update': 'แก้ไขอะไหล่',
  'stock.receive': 'รับอะไหล่เข้า',
  'stock_return.create': 'คืนอะไหล่',
  'stock_transfer.create': 'เบิกจ่ายอะไหล่',
  'ticket.accept': 'รับงาน',
  'ticket.assign': 'มอบหมายช่าง',
  'ticket.cancel': 'ยกเลิกใบงาน',
  'ticket.cancel_approve': 'อนุมัติการยกเลิก',
  'ticket.cancel_reject': 'ไม่อนุมัติการยกเลิก',
  'ticket.cancel_request': 'ขอยกเลิกใบงาน',
  'ticket.create': 'แจ้งซ่อม',
  'ticket.edit': 'แก้ไขใบงาน',
  'ticket.expenses': 'บันทึกค่าใช้จ่าย',
  'ticket.repair_log': 'บันทึกการซ่อม',
  'ticket.repair_team': 'แก้ไขผู้ร่วมงาน',
  'ticket.replacement_details': 'บันทึกข้อมูลการเปลี่ยนเครื่อง',
  'ticket.reporter_inspection': 'ผู้แจ้งตรวจรับงาน',
  'ticket.status_change': 'เปลี่ยนสถานะใบงาน',
  'ticket.submit_to_reporter': 'ส่งงานให้ผู้แจ้ง',
  'ticket.vendor_details': 'บันทึกข้อมูลผู้รับเหมา',
  'user.create': 'เพิ่มสมาชิก',
  'user.reset_password': 'รีเซ็ตรหัสผ่าน',
  'user.role_update': 'เปลี่ยนสิทธิ์สมาชิก',
  'user.status_update': 'เปลี่ยนสถานะสมาชิก',
  'user.update': 'แก้ไขข้อมูลสมาชิก',
};

const OTHER_GROUP = 'อื่น ๆ';

const GROUPS: { label: string; prefixes: string[] }[] = [
  { label: 'ใบงานซ่อม', prefixes: ['ticket'] },
  { label: 'ขอเบิกอะไหล่', prefixes: ['material_request'] },
  { label: 'สต๊อกและอะไหล่', prefixes: ['spare_part', 'stock'] },
  { label: 'เบิกจ่ายและคืน', prefixes: ['stock_transfer', 'stock_return'] },
  { label: 'สมาชิก', prefixes: ['account', 'user'] },
  { label: 'อุปกรณ์และ PM', prefixes: ['asset', 'pm', 'pm_plan'] },
  { label: 'ข้อมูลกลาง', prefixes: ['master_data'] },
];

/** An action without a translation keeps its code, so a new one is still visible. */
export const auditActionLabel = (action: string) => ACTION_LABELS[action] ?? action;

export const auditGroupOf = (action: string) =>
  GROUPS.find((group) => group.prefixes.includes(action.split('.')[0]))?.label ?? OTHER_GROUP;

/** The groups that have entries, always in the same order. */
export function auditGroupsIn(actions: string[]) {
  const used = new Set(actions.map(auditGroupOf));
  return [...GROUPS.map((group) => group.label), OTHER_GROUP].filter((label) => used.has(label));
}
