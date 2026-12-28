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

// ----------------------------------------------------------------------
// Simulated data (fresh mock data, not copied from screenshots)
// ----------------------------------------------------------------------

export const CURRENT_USER = {
  name: 'ธนากร วัฒนากูล',
  nickname: 'ต้น',
  employeeCode: '0188402109',
  department: 'แผนกวิศวกรรมคลัง',
  phone: '089-452-8810',
  roleLabel: 'สิทธิ์: ผู้แจ้งซ่อม + ช่างผู้ซ่อม + Supervisor + Admin',
};

export const INITIAL_TICKETS: RepairTicket[] = [
  {
    id: 'MC-2610-00108',
    queueNo: 1,
    createdAt: '05/10/2569 08:15:00',
    createdShort: '5/10/69 08:15',
    reporterName: 'ปิยดา ศ***',
    reporterDept: 'คลังสินค้าโซน B',
    technicianName: 'กิตติพงษ์ จ***',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานไฟฟ้า',
    categoryShort: 'ไฟ',
    issue: 'หลอดไฟโถงจ่ายสินค้าเลน 4 กระพริบและดับบางจุด',
    location: 'คลัง B · เลน 4',
    durationText: '71 วัน 14 ชม.',
    durationHours: 1718,
    status: 'waiting_parts',
    carriedOver: true,
    critical: true,
    partsCost: 1850,
    extraCost: 0,
    vatCost: 129.5,
    acceptedAt: '05/10/2569 09:05:00',
  },
  {
    id: 'MC-2610-00142',
    queueNo: 2,
    createdAt: '12/10/2569 13:40:00',
    createdShort: '12/10/69 13:40',
    reporterName: 'วรพล ช*****',
    reporterDept: 'แผนกจัดส่ง',
    technicianName: 'สมชาย ล***',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานซ่อมบำรุงทั่วไป',
    categoryShort: 'ซ่',
    issue: 'ล้อประตูม้วนช่องโหลด 12 ฝืดและมีเสียงเสียดสี',
    location: 'Dock 12',
    durationText: '64 วัน 9 ชม.',
    durationHours: 1545,
    status: 'accepted',
    carriedOver: true,
    critical: true,
    partsCost: 0,
    extraCost: 0,
    vatCost: 0,
    acceptedAt: '12/10/2569 15:10:00',
  },
  {
    id: 'MC-2611-00215',
    queueNo: 3,
    createdAt: '02/11/2569 10:20:00',
    createdShort: '2/11/69 10:20',
    reporterName: 'ณัฐพล พ****',
    reporterDept: 'Support ASRS',
    technicianName: 'อนุชา ม***',
    section: 'ส่วนงาน Support ASRS',
    category: 'งานซ่อม ASRS',
    categoryShort: 'AS',
    issue: 'เซนเซอร์ตรวจจับพาเลทสายพาน C-04 ส่งสัญญาณไม่นิ่ง',
    location: 'ASRS โซน C',
    durationText: '43 วัน 12 ชม.',
    durationHours: 1044,
    status: 'waiting_parts',
    carriedOver: true,
    critical: true,
    partsCost: 4200,
    extraCost: 500,
    vatCost: 329,
    acceptedAt: '02/11/2569 11:00:00',
  },
  {
    id: 'MC-2611-00289',
    queueNo: 4,
    createdAt: '18/11/2569 16:05:00',
    createdShort: '18/11/69 16:05',
    reporterName: 'สุภาพร ท****',
    reporterDept: 'ฝ่ายบุคคล',
    technicianName: '-',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานสาธารณูปโภค',
    categoryShort: 'สา',
    issue: 'ก๊อกน้ำอัตโนมัติห้องน้ำชายชั้น 2 น้ำไหลไม่หยุด',
    location: 'อาคารสำนักงาน ชั้น 2',
    durationText: '27 วัน 6 ชม.',
    durationHours: 654,
    status: 'waiting',
    carriedOver: true,
    critical: true,
    partsCost: 0,
    extraCost: 0,
    vatCost: 0,
  },
  {
    id: 'MC-2612-00311',
    queueNo: 5,
    createdAt: '04/12/2569 09:12:00',
    createdShort: '4/12/69 09:12',
    reporterName: 'ธีรภัทร ว***',
    reporterDept: 'แผนกแพ็กสินค้า',
    technicianName: '-',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานไอที',
    categoryShort: 'ไอ',
    issue: 'เครื่องพิมพ์สติกเกอร์บาร์โค้ดโต๊ะ 7 พิมพ์เส้นขาด',
    location: 'Packing Station 7',
    durationText: '11 วัน 14 ชม.',
    durationHours: 278,
    status: 'waiting',
    partsCost: 0,
    extraCost: 0,
    vatCost: 0,
  },
  {
    id: 'MC-2612-00319',
    queueNo: 6,
    createdAt: '07/12/2569 14:30:00',
    createdShort: '7/12/69 14:30',
    reporterName: 'อรุณี ค*****',
    reporterDept: 'ฝ่ายจัดซื้อ',
    technicianName: 'กิตติพงษ์ จ***',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานไฟฟ้า',
    categoryShort: 'ไฟ',
    issue: 'ปลั๊กไฟชุดโต๊ะประชุมห้อง B มีกลิ่นร้อนเมื่อต่อโปรเจกเตอร์',
    location: 'ห้องประชุม B',
    durationText: '8 วัน 8 ชม.',
    durationHours: 200,
    status: 'accepted',
    partsCost: 420,
    extraCost: 0,
    vatCost: 29.4,
    acceptedAt: '07/12/2569 15:00:00',
  },
  {
    id: 'MC-2612-00325',
    queueNo: 7,
    createdAt: '10/12/2569 08:45:00',
    createdShort: '10/12/69 08:45',
    reporterName: 'ปกรณ์ ส***',
    reporterDept: 'รับสินค้าเข้า',
    technicianName: 'อนุชา ม***',
    section: 'ส่วนงาน Support ASRS',
    category: 'งานซ่อม ASRS',
    categoryShort: 'AS',
    issue: 'มอเตอร์ Lift ขาขึ้นชะลอความเร็วผิดปกติช่วงโหลดหนัก',
    location: 'ASRS Lift-02',
    durationText: '5 วัน 14 ชม.',
    durationHours: 134,
    status: 'repairing',
    partsCost: 0,
    extraCost: 0,
    vatCost: 0,
    acceptedAt: '10/12/2569 09:30:00',
  },
  {
    id: 'MC-2612-00330',
    queueNo: null,
    createdAt: '11/12/2569 11:20:00',
    createdShort: '11/12/69 11:20',
    reporterName: 'ชลธิชา ป***',
    reporterDept: 'ควบคุมคุณภาพ',
    technicianName: 'สมชาย ล***',
    closerName: 'สมชาย ล***',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานซ่อมบำรุงทั่วไป',
    categoryShort: 'ซ่',
    issue: 'บานพับตู้เก็บตัวอย่างเอกสารหลวมปิดไม่สนิท',
    location: 'ห้อง QC',
    durationText: '3 ชม.',
    durationHours: 3,
    status: 'closed',
    partsCost: 180,
    extraCost: 0,
    vatCost: 12.6,
    acceptedAt: '11/12/2569 12:00:00',
    closedAt: '11/12/2569 14:20:00',
  },
  {
    id: 'MC-2612-00334',
    queueNo: null,
    createdAt: '12/12/2569 09:00:00',
    createdShort: '12/12/69 09:00',
    reporterName: 'กมลชนก ก***',
    reporterDept: 'ฝ่ายคลังอะไหล่',
    technicianName: 'ธนากร ว***',
    closerName: 'ธนากร ว***',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานไอที',
    categoryShort: 'ไอ',
    issue: 'หน้าจอเครื่องสแกนประจำจุดจ่ายงานค้างหลังอัปเดต',
    location: 'คลังอะไหล่ จุด A',
    durationText: '1 ชม.',
    durationHours: 1,
    status: 'closed',
    partsCost: 0,
    extraCost: 0,
    vatCost: 0,
    acceptedAt: '12/12/2569 09:15:00',
    closedAt: '12/12/2569 10:00:00',
  },
  {
    id: 'MC-2612-00339',
    queueNo: null,
    createdAt: '13/12/2569 15:10:00',
    createdShort: '13/12/69 15:10',
    reporterName: 'เอกชัย ร****',
    reporterDept: 'ซ่อมบำรุง',
    technicianName: 'อนุชา ม***',
    closerName: 'อนุชา ม***',
    section: 'ส่วนงาน Support ASRS',
    category: 'งาน PM ASRS',
    categoryShort: 'PM',
    issue: 'ตรวจเช็กความตึงสายพานและหล่อลื่นรางเลื่อนประจำเดือน',
    location: 'ASRS โซน A',
    durationText: '5 ชม.',
    durationHours: 5,
    status: 'closed',
    partsCost: 650,
    extraCost: 0,
    vatCost: 45.5,
    acceptedAt: '13/12/2569 15:30:00',
    closedAt: '13/12/2569 20:10:00',
  },
  {
    id: 'MC-2612-00342',
    queueNo: null,
    createdAt: '14/12/2569 10:05:00',
    createdShort: '14/12/69 10:05',
    reporterName: 'มณีรัตน์ ย***',
    reporterDept: 'ธุรการคลัง',
    technicianName: '-',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานไอที',
    categoryShort: 'ไอ',
    issue: 'แจ้งซ่อมเมาส์ไร้สายซ้ำกับใบงานเดิม (ขอยกเลิก)',
    location: 'โต๊ะธุรการ 2',
    durationText: '0 ชม.',
    durationHours: 0,
    status: 'cancelled',
    partsCost: 0,
    extraCost: 0,
    vatCost: 0,
  },
  {
    id: 'MC-2612-00348',
    queueNo: null,
    createdAt: '15/12/2569 07:50:00',
    createdShort: '15/12/69 07:50',
    reporterName: 'วีรศักดิ์ ป***',
    reporterDept: 'สาธารณูปโภค',
    technicianName: 'กิตติพงษ์ จ***',
    closerName: 'กิตติพงษ์ จ***',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    category: 'งานสาธารณูปโภค',
    categoryShort: 'สา',
    issue: 'ปรับแรงดันปั๊มน้ำเสริมและเปลี่ยนซีลยางกันซึม',
    location: 'ห้องปั๊มน้ำหลัก',
    durationText: '4 ชม.',
    durationHours: 4,
    status: 'closed',
    partsCost: 340,
    extraCost: 0,
    vatCost: 23.8,
    acceptedAt: '15/12/2569 08:15:00',
    closedAt: '15/12/2569 11:50:00',
  },
];

export const INITIAL_SPARE_PARTS: SparePartItem[] = [
  {
    id: 'SP-001',
    code: 'EL-LED-120',
    barcode: '8859001001204',
    name: 'หลอดไฟ High Bay LED 120W',
    unit: 'ดวง',
    costPerUnit: 890,
    reorderPoint: 10,
    stockQty: 18,
    category: 'ไฟฟ้า',
  },
  {
    id: 'SP-002',
    code: 'AS-SNS-04',
    barcode: '8859001002041',
    name: 'Photoelectric Sensor โซนสายพาน',
    unit: 'ตัว',
    costPerUnit: 1450,
    reorderPoint: 4,
    stockQty: 3,
    category: 'ASRS',
  },
  {
    id: 'SP-003',
    code: 'MT-BLT-62',
    barcode: '8859001003628',
    name: 'สายพานลำเลียงหน้ากว้าง 62 มม.',
    unit: 'เส้น',
    costPerUnit: 620,
    reorderPoint: 6,
    stockQty: 12,
    category: 'เครื่องกล',
  },
  {
    id: 'SP-004',
    code: 'PL-SL-08',
    barcode: '8859001004083',
    name: 'ซีลยางกันซึมปั๊มน้ำ 1 นิ้ว',
    unit: 'ชุด',
    costPerUnit: 170,
    reorderPoint: 8,
    stockQty: 15,
    category: 'สาธารณูปโภค',
  },
  {
    id: 'SP-005',
    code: 'IT-TH-203',
    barcode: '8859001005202',
    name: 'หัวพิมพ์สติกเกอร์ความร้อน 203 dpi',
    unit: 'ชิ้น',
    costPerUnit: 2950,
    reorderPoint: 2,
    stockQty: 5,
    category: 'ไอที',
  },
];

export const INITIAL_STOCK_MOVEMENTS: StockMovement[] = [
  {
    id: 'MV-101',
    timestamp: '15/12/2569 10:15',
    partName: 'หลอดไฟ High Bay LED 120W',
    type: 'รับเข้า',
    change: 10,
    balance: 18,
    refDoc: 'GR-2612-0041',
    actor: 'ธนากร วัฒนากูล',
  },
  {
    id: 'MV-102',
    timestamp: '15/12/2569 09:20',
    partName: 'ซีลยางกันซึมปั๊มน้ำ 1 นิ้ว',
    type: 'เบิกใช้',
    change: -2,
    balance: 15,
    refDoc: 'MC-2612-00348',
    actor: 'กิตติพงษ์ จันทรา',
  },
  {
    id: 'MV-103',
    timestamp: '14/12/2569 16:40',
    partName: 'Photoelectric Sensor โซนสายพาน',
    type: 'เบิกใช้',
    change: -1,
    balance: 3,
    refDoc: 'MC-2611-00215',
    actor: 'อนุชา มงคล',
  },
];

export const INITIAL_MATERIAL_REQUESTS: MaterialRequestItem[] = [
  {
    id: 'MR-2612-011',
    jobId: 'MC-2610-00108',
    partCode: 'EL-LED-120',
    partName: 'หลอดไฟ High Bay LED 120W',
    qty: 4,
    unit: 'ดวง',
    requester: 'กิตติพงษ์ จันทรา',
    status: 'อนุมัติแล้ว',
    erpDocNo: 'ERP-IS-88241',
    createdAt: '14/12/2569 11:30',
    note: 'เปลี่ยนหลอดไฟเลน 4 ที่ดับต่อเนื่อง',
  },
  {
    id: 'MR-2612-012',
    jobId: 'MC-2611-00215',
    partCode: 'AS-SNS-04',
    partName: 'Photoelectric Sensor โซนสายพาน',
    qty: 2,
    unit: 'ตัว',
    requester: 'อนุชา มงคล',
    status: 'รออนุมัติ',
    erpDocNo: '-',
    createdAt: '15/12/2569 08:50',
    note: 'สต๊อกคงเหลือต่ำกว่าเกณฑ์ขั้นต่ำ ขอเบิกสำรอง 1 ตัว',
  },
];

export const MACHINE_RELIABILITY_DATA: MachineReliability[] = [
  {
    id: 'M-01',
    name: 'Crane-A01',
    subtitle: 'เชื่อมโยง Machine Master แล้ว',
    breakdowns: 12,
    closed: 10,
    mttrHours: 4.8,
    mtbfHours: 142.5,
    repeatCount: 3,
    pmIntervalDays: 14,
    pmNote: 'ตรวจสอบรางเลื่อน เซนเซอร์หยุดจังหวะ และทำความสะอาดหน้าสัมผัสทุก 2 สัปดาห์',
  },
  {
    id: 'M-02',
    name: 'Crane-A02',
    subtitle: 'ยังไม่ผูก Machine Master',
    breakdowns: 9,
    closed: 8,
    mttrHours: 11.4,
    mtbfHours: 168.0,
    repeatCount: 2,
    pmIntervalDays: 14,
    pmNote: 'ตรวจความตึงสลิง สัญญาณขับมอเตอร์ และขันแน่นจุดยึดโครงสร้างหลัก',
  },
  {
    id: 'M-03',
    name: 'Conveyor-C04',
    subtitle: 'เชื่อมโยง Machine Master แล้ว',
    breakdowns: 7,
    closed: 6,
    mttrHours: 2.3,
    mtbfHours: 196.4,
    repeatCount: 1,
    pmIntervalDays: 30,
    pmNote: 'หล่อลื่นลูกปืนลูกกลิ้งและตรวจความเที่ยงตรงของโฟโต้เซนเซอร์ปลายราง',
  },
  {
    id: 'M-04',
    name: 'Lift-B02',
    subtitle: 'ยังไม่ผูก Machine Master',
    breakdowns: 5,
    closed: 4,
    mttrHours: 18.2,
    mtbfHours: 224.8,
    repeatCount: 1,
    pmIntervalDays: 30,
    pmNote: 'ตรวจระดับน้ำมันไฮดรอลิก เบรกไฟฟ้า และระบบนิรภัยป้องกันโอเวอร์โหลด',
  },
  {
    id: 'M-05',
    name: 'Dock-Door-12',
    subtitle: 'เชื่อมโยง Machine Master แล้ว',
    breakdowns: 4,
    closed: 3,
    mttrHours: 6.5,
    mtbfHours: 280.0,
    repeatCount: 0,
    pmIntervalDays: 30,
    pmNote: 'ทำความสะอาดรางล้อประตูม้วนและหล่อลื่นสปริงถ่วงน้ำหนัก',
  },
];

export const INITIAL_MEMBERS: MemberAccount[] = [
  {
    id: 'U-01',
    employeeCode: '0188402109',
    fullName: 'ธนากร วัฒนากูล',
    nickname: 'ต้น',
    department: 'วิศวกรรมคลัง',
    position: 'หัวหน้าซ่อมบำรุง',
    section: 'ส่วนงาน Support ASRS',
    phone: '0894528810',
    online: true,
    lastSeen: '15/12/2569 22:50:12',
    accountStatus: 'ใช้งาน',
    roles: { reporter: true, technician: true, supervisor: true, admin: true },
  },
  {
    id: 'U-02',
    employeeCode: '0191203344',
    fullName: 'กิตติพงษ์ จันทรา',
    nickname: 'กอล์ฟ',
    department: 'เทคนิคอาคาร',
    position: 'ช่างไฟฟ้าอาวุโส',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    phone: '0812345678',
    online: true,
    lastSeen: '15/12/2569 22:42:08',
    accountStatus: 'ใช้งาน',
    roles: { reporter: true, technician: true, supervisor: false, admin: false },
  },
  {
    id: 'U-03',
    employeeCode: '0195501122',
    fullName: 'อนุชา มงคล',
    nickname: 'บอม',
    department: 'ASRS Support',
    position: 'วิศวกรควบคุม',
    section: 'ส่วนงาน Support ASRS',
    phone: '0869981123',
    online: false,
    lastSeen: '15/12/2569 17:30:45',
    accountStatus: 'ใช้งาน',
    roles: { reporter: true, technician: true, supervisor: true, admin: false },
  },
  {
    id: 'U-04',
    employeeCode: '0201104488',
    fullName: 'สมชาย ลิ้มเจริญ',
    nickname: 'ชาย',
    department: 'เทคนิคทั่วไป',
    position: 'ช่างซ่อมบำรุง',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    phone: '0923457789',
    online: false,
    lastSeen: '14/12/2569 16:10:05',
    accountStatus: 'ใช้งาน',
    roles: { reporter: true, technician: true, supervisor: false, admin: false },
  },
  {
    id: 'U-05',
    employeeCode: '0208809911',
    fullName: 'พิมพ์ชนก แสงทอง',
    nickname: 'พิม',
    department: 'ธุรการคลัง',
    position: 'เจ้าหน้าที่ประสานงาน',
    section: 'ส่วนงานซ่อมบำรุงเทคนิค',
    phone: '0956712340',
    online: false,
    lastSeen: '13/12/2569 14:25:30',
    accountStatus: 'ใช้งาน',
    roles: { reporter: true, technician: false, supervisor: true, admin: false },
  },
];

export const INITIAL_MASTER_DATA: MasterDataItem[] = [
  { id: 'MD-1', group: 'สถานที่', code: 'WH-A', name: 'คลังสินค้าโซน A', parentCode: 'DC-01', order: 1 },
  { id: 'MD-2', group: 'สถานที่', code: 'WH-B', name: 'คลังสินค้าโซน B', parentCode: 'DC-01', order: 2 },
  { id: 'MD-3', group: 'สถานที่', code: 'ASRS-C', name: 'พื้นที่อัตโนมัติ โซน C', parentCode: 'ASRS', order: 3 },
  { id: 'MD-4', group: 'ประเภทงาน', code: 'JOB-EL', name: 'งานไฟฟ้า', parentCode: 'MT', order: 1 },
  { id: 'MD-5', group: 'ประเภทงาน', code: 'JOB-IT', name: 'งานไอที', parentCode: 'MT', order: 2 },
  { id: 'MD-6', group: 'แผนก', code: 'DEP-01', name: 'ส่วนงานซ่อมบำรุงเทคนิค', parentCode: 'ROOT', order: 1 },
];

export const INITIAL_NAS_TOKENS: NasTokenItem[] = [
  {
    id: 'TK-1',
    name: 'Backup NAS ห้องเซิร์ฟเวอร์',
    maskedToken: 'nas_mock92ab1c••••••••',
    createdAt: '15/12/2569 14:30:00',
    lastUsed: 'ยังไม่เคยใช้งาน',
    status: 'ใช้งานอยู่',
  },
];

export const CATEGORY_SUMMARY = [
  { name: 'งานซ่อมบำรุงทั่วไป', count: 24, percent: 34, color: '#22c55e' },
  { name: 'งานไอที', count: 18, percent: 26, color: '#3b82f6' },
  { name: 'งานสาธารณูปโภค', count: 9, percent: 13, color: '#f59e0b' },
  { name: 'งานไฟฟ้า', count: 7, percent: 10, color: '#eab308' },
  { name: 'งานซ่อม ASRS', count: 8, percent: 11, color: '#8b5cf6' },
  { name: 'งาน PM ASRS', count: 4, percent: 6, color: '#ef4444' },
];

export const FREQUENT_ISSUES = [
  { rank: 1, title: 'ระบบแสงสว่างและหลอดไฟโถง', category: 'งานไฟฟ้า', count: 42 },
  { rank: 2, title: 'เซนเซอร์และสายพานลำเลียง', category: 'งานซ่อม ASRS', count: 19 },
  { rank: 3, title: 'เครื่องพิมพ์บาร์โค้ดและสติกเกอร์', category: 'งานไอที', count: 15 },
  { rank: 4, title: 'ประตูม้วนและล้อช่องโหลด', category: 'งานซ่อมบำรุงทั่วไป', count: 11 },
  { rank: 5, title: 'ระบบประปาและก๊อกน้ำอาคาร', category: 'งานสาธารณูปโภค', count: 8 },
  { rank: 6, title: 'ตรวจเช็ก PM ประจำเดือน', category: 'งาน PM ASRS', count: 6 },
];

export const MONTHLY_COST_SUMMARY = [
  { month: 'ธ.ค. 2569', jobs: 38, total: 14820 },
  { month: 'พ.ย. 2569', jobs: 112, total: 36450 },
  { month: 'ต.ค. 2569', jobs: 146, total: 42190 },
  { month: 'ก.ย. 2569', jobs: 98, total: 28700 },
  { month: 'ส.ค. 2569', jobs: 74, total: 19840 },
];

export const LINE_REPORT_TEMPLATE = `📋 สรุปผลการปฏิบัติงาน แผนกเทคนิค (ข้อมูลจำลอง)
ศูนย์กระจายสินค้า | ประจำเดือน ธันวาคม 2569 · รวมทั้งแผนกเทคนิค

📊 ภาพรวมผลการดำเนินงาน
• งานที่ได้รับมอบหมาย 70 งาน
• ดำเนินการแล้วเสร็จ 48 งาน
• งานคงค้าง 22 งาน
• อัตราปิดงาน 68.6%
• อัตรากำลังพลรวม 4 คน — เทคนิคซ่อมบำรุง 2 คน | Support ASRS 2 คน
• ส่วนงานซ่อมบำรุงเทคนิค: 58 งาน | ปิด 40 | คงค้าง 18 | 29.0 งาน/คน
• ส่วนงาน Support ASRS: 12 งาน | ปิด 8 | คงค้าง 4 | 6.0 งาน/คน
• ยกเลิกงาน 3 งาน (ไม่นำมาคำนวณอัตราปิดงาน)

🔧 สรุปตามกลุ่มงาน
1. งานซ่อมบำรุงทั่วไป — 24 งาน (34.3%) | ปิด 16 | คงค้าง 8
2. งานไอที — 18 งาน (25.7%) | ปิด 13 | คงค้าง 5
3. งานสาธารณูปโภค — 9 งาน (12.9%) | ปิด 7 | คงค้าง 2
4. งานซ่อม ASRS — 8 งาน (11.4%) | ปิด 5 | คงค้าง 3
5. งานไฟฟ้า — 7 งาน (10.0%) | ปิด 4 | คงค้าง 3
6. งาน PM ASRS — 4 งาน (5.7%) | ปิด 3 | คงค้าง 1

⏱ งานคงค้างที่ต้องติดตาม
1. MC-2610-00108 · หลอดไฟโถงจ่ายสินค้าเลน 4 กระพริบ | รออะไหล่
2. MC-2610-00142 · ล้อประตูม้วนช่องโหลด 12 ฝืด | รับงาน
3. MC-2611-00215 · เซนเซอร์สายพาน C-04 ส่งสัญญาณไม่นิ่ง | รออะไหล่`;
