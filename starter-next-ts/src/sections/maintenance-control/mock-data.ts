import type { TicketStatus } from './theme';

// ----------------------------------------------------------------------

export type JobCategory =
  | 'งานซ่อมบำรุงทั่วไป'
  | 'งานไอที'
  | 'งานสาธารณูปโภค'
  | 'งานไฟฟ้า'
  | 'งานซ่อม ASRS'
  | 'งาน PM ASRS';

export type RepairLog = {
  id: string;
  by: string;
  at: string;
  detail: string;
};

export type TicketPhoto = {
  id: string;
  type: 'reporter_photo' | 'closing_photo';
  url: string;
  fileName?: string;
};

export type CancelRequestStatus = 'pending' | 'approved' | 'rejected';

export type TicketCancelRequest = {
  id: string;
  status: CancelRequestStatus;
  reason: string;
  previousStatus: TicketStatus;
  requestedById?: string;
  requestedByName: string;
  requestedAt: string;
  reviewedByName?: string;
  reviewedAt?: string;
};

/** A request as listed on the approval page, with the ticket it is about. */
export type CancelRequestItem = TicketCancelRequest & {
  ticketNo: string;
  ticketIssue: string;
  ticketStatus: TicketStatus;
  ticketCategory: string;
  ticketLocation: string;
  reporterName: string;
  technicianName: string;
};

export type TicketDurationStepKey = 'waiting' | 'working' | 'inspecting' | 'closed';

export type TicketDurationStepState = 'done' | 'active' | 'pending';

export type TicketDurationStep = {
  key: TicketDurationStepKey;
  seconds: number;
  state: TicketDurationStepState;
};

export type RepairTicket = {
  id: string;
  queueNo: number | null;
  createdAt: string;
  createdShort: string;
  reporterId?: string;
  reporterName: string;
  reporterDept: string;
  technicianName: string;
  technicianId?: string;
  closerName?: string;
  reporterPhone?: string;
  technicianPhone?: string;
  deviceName?: string;
  zone?: string;
  assetCode?: string;
  breakdownGroup?: string;
  urgency?: 'ปกติ' | 'เร่งด่วน' | 'วิกฤต';
  workingWith?: string;
  serviceReceiver?: string;
  repairLogs?: RepairLog[];
  photos?: TicketPhoto[];
  section: 'ส่วนงานซ่อมบำรุงเทคนิค' | 'ส่วนงาน Support ASRS';
  category: JobCategory;
  categoryId?: string;
  sectionId?: string;
  zoneId?: string;
  assetId?: string;
  categoryShort: string;
  issue: string;
  location: string;
  durationText: string;
  durationHours: number;
  durationSteps?: TicketDurationStep[];
  totalDurationSeconds?: number;
  overdue?: boolean;
  needsAttention?: boolean;
  status: TicketStatus;
  carriedOver?: boolean;
  critical?: boolean;
  partsCost: number;
  extraCost: number;
  vatCost: number;
  laborCost?: number;
  externalServiceCost?: number;
  travelCost?: number;
  repairResult?: string;
  inspectionResult?: string;
  inspectionNote?: string;
  reporterSignatureUrl?: string;
  reporterSignatureName?: string;
  reporterSignedAt?: string;
  inspectedAt?: string;
  vendorName?: string;
  vendorPhone?: string;
  vendorAppointmentAt?: string;
  vendorQuoteNo?: string;
  vendorCost?: number;
  vendorNote?: string;
  replacementReason?: string;
  replacementItems?: string;
  replacementBudget?: number;
  replacementApprover?: string;
  acceptedAt?: string;
  closedAt?: string;
  cancelRequests?: TicketCancelRequest[];
};

export type MaterialRequestItem = {
  id: string;
  jobId: string;
  partCode: string;
  partName: string;
  qty: number;
  unit: string;
  requester: string;
  status: 'รออนุมัติ' | 'อนุมัติแล้ว' | 'เบิก ERP แล้ว' | 'ปฏิเสธ';
  erpDocNo: string;
  createdAt: string;
  note: string;
  amount?: number;
};

export type SparePartItem = {
  id: string;
  code: string;
  barcode: string;
  name: string;
  unit: string;
  costPerUnit: number;
  reorderPoint: number;
  stockQty: number;
  category: string;
  imageUrl?: string;
  erpMaterialCode?: string;
  supplierName?: string;
  storageLocation?: string;
  isExternalPurchase?: boolean;
  priceMode?: 'excl' | 'incl';
  vatRate?: number | null;
  costInclVat?: number;
};

export type StockMovement = {
  id: string;
  timestamp: string;
  partName: string;
  type:
    | 'รับเข้า'
    | 'เบิกใช้'
    | 'จ่ายสาขา'
    | 'ยืมทดสอบ'
    | 'นำไปประกอบ'
    | 'คืนคลัง'
    | 'ยกเลิกใบเบิก'
    | 'ปรับยอด';
  change: number;
  balance: number;
  refDoc: string;
  actor: string;
};

export type MachineReliability = {
  id: string;
  name: string;
  subtitle: string;
  breakdowns: number;
  closed: number;
  mttrHours: number;
  mtbfHours: number | null;
  repeatCount: number;
  pmIntervalDays: number;
  pmNote: string;
};

export type MemberAccount = {
  id: string;
  employeeCode: string;
  fullName: string;
  nickname: string;
  department: string;
  position: string;
  section: string;
  phone: string;
  online: boolean;
  lastSeen: string;
  accountStatus: 'ใช้งาน' | 'ระงับชั่วคราว';
  roles: {
    reporter: boolean;
    technician: boolean;
    supervisor: boolean;
    admin: boolean;
  };
};

export type MasterDataGroup =
  | 'สถานที่'
  | 'โซน'
  | 'ประเภทงาน'
  | 'หัวข้องาน'
  | 'หน่วยนับ'
  | 'แผนก'
  | 'ตำแหน่ง'
  | 'ส่วนงาน'
  | 'กลุ่ม Breakdown'
  | 'ประเภทอะไหล่';

export type MasterDataItem = {
  id: string;
  group: MasterDataGroup;
  code: string;
  name: string;
  parentCode: string;
  order: number;
};

export type NasTokenItem = {
  id: string;
  name: string;
  maskedToken: string;
  createdAt: string;
  lastUsed: string;
  lastUsedIp?: string;
  revokedAt?: string;
  status: 'ใช้งานอยู่' | 'ยกเลิกแล้ว';
};
