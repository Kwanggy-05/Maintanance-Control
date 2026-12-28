import type { RepairTicket, MemberAccount, SparePartItem, MachineReliability } from './mock-data';

// ----------------------------------------------------------------------
// Types moved from server-data.ts (server-side query result shapes)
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

export type MemberSectionOption = {
  id: string;
  code: string;
  name: string;
};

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
  returnedQty?: number;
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

export type BranchTransferEvidenceView = {
  id: string;
  url: string;
  fileName: string;
};

export type BranchTransferDetailView = BranchTransferDocView & {
  evidence: BranchTransferEvidenceView[];
  signatures: {
    keyerUrl: string | null;
    senderUrl: string | null;
    receiverUrl: string | null;
  };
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

export type BranchIssueInitialData = {
  branches: BranchOption[];
  parts: SparePartItem[];
  docs: BranchTransferDocView[];
  initialReport: StockReportData;
  today: string;
  month: string;
};

// ----------------------------------------------------------------------
// Types moved from actions.ts (payload shapes used by client wrappers)
// ----------------------------------------------------------------------

export type ActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

export type TicketFormOptions = {
  categories: { id: string; code: string; name: string }[];
  zones: { id: string; code: string; name: string }[];
  sections: { id: string; code: string; name: string }[];
  assets: { id: string; code: string; name: string }[];
  technicians: { id: string; name: string; phone?: string }[];
  branches: string[];
};

// Reports, as answered by /api/reports/*. The backend does all the counting.

export type ReportSection = 'all' | 'maint' | 'asrs';

export type Manpower = { techCount: number; asrsCount: number };

export type KpiStats = {
  total: number;
  assigned: number;
  closed: number;
  pending: number;
  cancelled: number;
  closeRate: number;
  completionRate: number;
};

export type CategoryStat = {
  name: string;
  count: number;
  closed: number;
  pending: number;
  percent: number;
};

export type SectionStat = {
  key: 'maint' | 'asrs';
  name: string;
  shortName: string;
  total: number;
  closed: number;
  pending: number;
  cancelled: number;
  closedPercent: number;
  manpower: number;
  receivedPerManpower: number;
  closedPerManpower: number;
};

export type SectionProgress = {
  name: string;
  total: number;
  closed: number;
  open: number;
  closedPercent: number;
};

export type SlaSummary = {
  closedCount: number;
  averageClosedHours: number;
  closedInSlaCount: number;
  closedInSlaPercent: number;
  overdueCount: number;
};

export type OverviewReport = { tickets: RepairTicket[]; sla: SlaSummary };

export type TvReport = {
  tickets: RepairTicket[];
  sla: SlaSummary;
  openCount: number;
  cancelledCount: number;
  closedPercent: number;
  overduePercent: number;
  receivedToday: number;
  closedToday: number;
  sections: SectionProgress[];
  days: { date: string; received: number; closed: number }[];
};

export type RealtimeReport = {
  total: number;
  inProgress: number;
  inProgressPercent: number;
  closed: number;
  closedPercent: number;
  categories: { name: string; count: number; percent: number }[];
  sections: SectionProgress[];
  lineText: string;
};

export type JobReport = {
  tickets: RepairTicket[];
  kpi: KpiStats;
  categories: CategoryStat[];
  sections: SectionStat[];
};

export type MonthlySummary = {
  monthLabel: string;
  sectionLabel: string;
  kpi: KpiStats;
  closedCategories: CategoryStat[];
  insights: string[];
  unrepairable: RepairTicket[];
  pending: RepairTicket[];
  pendingTotal: number;
  summary: string;
};

export type ExecutiveDashboard = {
  monthLabel: string;
  sectionLabel: string;
  kpi: KpiStats;
  manpower: number;
  receivedPerPerson: number;
  closedPerPerson: number;
  weekly: { label: string; received: number; closed: number }[];
  closedCategories: CategoryStat[];
  sections: SectionStat[];
  summary: string;
};

export type HistoryReport = {
  tickets: RepairTicket[];
  categories: string[];
  periodLabel: string;
  closedCount: number;
  closedPercent: number;
  replacedPartsQty: number;
  costs: { parts: number; vat: number; extra: number; total: number };
  frequentCategories: { name: string; count: number }[];
  monthlyCosts: { month: string; jobs: number; total: number }[];
  year: string;
};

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

export type TicketExpenseType = 'labor' | 'external' | 'travel' | 'other';

export type TicketExpenseInput = {
  type: TicketExpenseType;
  detail?: string;
  amount: number;
};

export type VendorDetailsPayload = {
  vendorName: string;
  vendorPhone?: string;
  appointmentAt?: string;
  quoteNo?: string;
  cost?: number | string;
  note?: string;
};

export type ReplacementDetailsPayload = {
  reason: string;
  items?: string;
  budget?: number | string;
  approver?: string;
};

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

export type CreateMaterialRequestPayload = {
  ticketNo: string;
  partId: string;
  qty: number;
  note?: string;
  requesterName?: string;
};

export type DirectIssueMaterialRequestPayload = {
  ticketNo: string;
  items: { partId: string; qty: number }[];
  note?: string;
};

export type SparePartPriceMode = 'excl' | 'incl';

export type CreateSparePartPayload = {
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
};

export type UpdateSparePartPayload = Omit<CreateSparePartPayload, 'stockQty'> & {
  removeImage?: boolean;
};

export type CreateMasterDataPayload = {
  group: string;
  code: string;
  name: string;
  parentId?: string;
  parentCode?: string;
  order?: number;
};

export type CreateAssetPayload = {
  code: string;
  name: string;
  model?: string;
  serial?: string;
  location?: string;
  zone?: string;
  locationId?: string;
  zoneId?: string;
  warrantyEnd?: string;
};

export type CreatePmPlanPayload = {
  assetId: string;
  name: string;
  frequency: number;
  nextDue?: string;
  checklist?: string;
};

export type SaveManpowerSettingsPayload = {
  techCount: number;
  asrsCount: number;
};

export type SaveLineReportSnapshotPayload = {
  content: string;
  periodType: string;
  periodFrom?: string;
  periodTo?: string;
  section?: string;
  filters?: Record<string, unknown>;
};
