import type { MemberAccount, SparePartItem, CancelRequestItem } from './mock-data';
import type {
  MemberFormInput,
  StockReportData,
  NotificationItem,
  TicketFormOptions,
  CreateAssetPayload,
  StockReportFilters,
  TicketExpenseInput,
  CreatePmPlanPayload,
  VendorDetailsPayload,
  CreateSparePartPayload,
  UpdateSparePartPayload,
  CreateMasterDataPayload,
  BranchTransferDetailView,
  ReplacementDetailsPayload,
  UpdateTicketDetailsPayload,
  SaveManpowerSettingsPayload,
  CreateMaterialRequestPayload,
  SaveLineReportSnapshotPayload,
  DirectIssueMaterialRequestPayload,
} from './types';

import { apiFetch, jsonInit } from 'src/lib/api-client';

// ----------------------------------------------------------------------

type ActionResultLike = { ok: boolean; error: string; [key: string]: any };

const ticketPath = (ticketNo: string) => `/api/tickets/${encodeURIComponent(ticketNo)}`;
const memberPath = (userId: string) => `/api/members/${encodeURIComponent(userId)}`;
const requestPath = (requestNo: string) => `/api/material-requests/${encodeURIComponent(requestNo)}`;

// ----------------------------------------------------------------------
// Tickets
// ----------------------------------------------------------------------

export function getTicketFormOptions(): Promise<TicketFormOptions> {
  return apiFetch<TicketFormOptions>('/api/tickets/form-options');
}

export function createTicket(formData: FormData): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/tickets', { method: 'POST', body: formData });
}

export function updateTicketStatus(ticketNo: string, status: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/status`, jsonInit('PATCH', { status }));
}

export function updateTicketDetails(
  ticketNo: string,
  payload: UpdateTicketDetailsPayload
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/details`, jsonInit('PATCH', payload));
}

export function acceptTicket(ticketNo: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/accept`, { method: 'POST' });
}

export function assignTicket(
  ticketNo: string,
  technicianId: string,
  urgency: string
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(
    `${ticketPath(ticketNo)}/assign`,
    jsonInit('POST', { technicianId, urgency })
  );
}

/** Supervisor only: cancels at once. */
export function cancelTicket(ticketNo: string, reason: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/cancel`, jsonInit('POST', { reason }));
}

/** Technician/admin: asks a supervisor to cancel; the ticket waits as pending_cancel. */
export function requestTicketCancel(ticketNo: string, reason: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(
    `${ticketPath(ticketNo)}/cancel-request`,
    jsonInit('POST', { reason })
  );
}

const cancelRequestPath = (id: string) => `/api/cancel-requests/${encodeURIComponent(id)}`;

export function getCancelRequests(): Promise<CancelRequestItem[]> {
  return apiFetch<CancelRequestItem[]>('/api/cancel-requests');
}

export function approveCancelRequest(id: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${cancelRequestPath(id)}/approve`, { method: 'POST' });
}

export function rejectCancelRequest(id: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${cancelRequestPath(id)}/reject`, { method: 'POST' });
}

export function saveTicketExpenses(
  ticketNo: string,
  items: TicketExpenseInput[]
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/expenses`, jsonInit('PUT', { items }));
}

export function addRepairDetailLog(ticketNo: string, detail: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(
    `${ticketPath(ticketNo)}/repair-logs`,
    jsonInit('POST', { detail })
  );
}

export function saveRepairTeam(
  ticketNo: string,
  workingWith: string,
  serviceReceiver: string
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(
    `${ticketPath(ticketNo)}/repair-team`,
    jsonInit('PUT', { workingWith, serviceReceiver })
  );
}

export function saveVendorDetails(
  ticketNo: string,
  payload: VendorDetailsPayload
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/vendor`, jsonInit('PUT', payload));
}

export function saveReplacementDetails(
  ticketNo: string,
  payload: ReplacementDetailsPayload
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/replacement`, jsonInit('PUT', payload));
}

export function submitRepairToReporter(
  ticketNo: string,
  formData?: FormData
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/submit-repair`, {
    method: 'POST',
    ...(formData ? { body: formData } : {}),
  });
}

export function submitReporterInspection(
  ticketNo: string,
  formData: FormData
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${ticketPath(ticketNo)}/inspection`, {
    method: 'POST',
    body: formData,
  });
}

// ----------------------------------------------------------------------
// Members
// ----------------------------------------------------------------------

export function fetchMembers(): Promise<MemberAccount[]> {
  return apiFetch<MemberAccount[]>('/api/members');
}

export function createMember(payload: MemberFormInput): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/members', jsonInit('POST', payload));
}

export function updateMember(userId: string, payload: MemberFormInput): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(memberPath(userId), jsonInit('PATCH', payload));
}

export function updateMemberRole(
  userId: string,
  role: string,
  value: boolean
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${memberPath(userId)}/role`, jsonInit('PATCH', { role, value }));
}

export function updateMemberAccountStatus(
  userId: string,
  status: string
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${memberPath(userId)}/status`, jsonInit('PATCH', { status }));
}

export function resetMemberPassword(
  userId: string,
  newPassword?: string
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(
    `${memberPath(userId)}/reset-password`,
    jsonInit('POST', { newPassword })
  );
}

export function refreshOnlineStatuses(): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/members/refresh-online', { method: 'POST' });
}

export function fetchMemberPresence(): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/members/presence', { method: 'POST' });
}

// ----------------------------------------------------------------------
// Material requests
// ----------------------------------------------------------------------

export function createMaterialRequest(
  payload: CreateMaterialRequestPayload
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/material-requests', jsonInit('POST', payload));
}

export function directIssueMaterialRequest(
  payload: DirectIssueMaterialRequestPayload
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/material-requests/direct-issue', jsonInit('POST', payload));
}

export function approveMaterialRequest(requestNo: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${requestPath(requestNo)}/approve`, { method: 'POST' });
}

export function issueMaterialRequest(requestNo: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${requestPath(requestNo)}/issue`, { method: 'POST' });
}

export function rejectMaterialRequest(
  requestNo: string,
  reason?: string
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`${requestPath(requestNo)}/reject`, jsonInit('POST', { reason }));
}

// ----------------------------------------------------------------------
// Inventory
// ----------------------------------------------------------------------

export function fetchSpareParts(): Promise<SparePartItem[]> {
  return apiFetch<SparePartItem[]>('/api/spare-parts');
}

export function fetchStockReport(filters: StockReportFilters): Promise<StockReportData> {
  return apiFetch<StockReportData>('/api/reports/stock', jsonInit('POST', filters));
}

function sparePartFormData(
  payload: UpdateSparePartPayload & { stockQty?: number }
): FormData {
  const formData = new FormData();
  const append = (key: string, value: unknown) => {
    if (value !== undefined && value !== null) formData.append(key, String(value));
  };
  append('code', payload.code);
  append('barcode', payload.barcode);
  append('erpMaterialCode', payload.erpMaterialCode);
  append('name', payload.name);
  append('unit', payload.unit);
  append('costInput', payload.costInput);
  append('priceMode', payload.priceMode);
  append('vatRate', payload.vatRate);
  append('reorderPoint', payload.reorderPoint);
  append('stockQty', payload.stockQty);
  append('supplierName', payload.supplierName);
  append('storageLocation', payload.storageLocation);
  append('isExternalPurchase', payload.isExternalPurchase);
  append('categoryId', payload.categoryId);
  if (payload.removeImage) append('removeImage', 'true');
  if (payload.image) formData.append('image', payload.image);
  return formData;
}

export function createSparePart(payload: CreateSparePartPayload): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/spare-parts', {
    method: 'POST',
    body: sparePartFormData(payload),
  });
}

export function updateSparePart(
  partId: string,
  payload: UpdateSparePartPayload
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`/api/spare-parts/${encodeURIComponent(partId)}`, {
    method: 'PATCH',
    body: sparePartFormData(payload),
  });
}

export function receiveStockByBarcode(barcode: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/stock/receive-barcode', jsonInit('POST', { barcode }));
}

export function receiveStockBatch(payload: {
  barcode: string;
  qty: number;
  refDoc?: string;
}): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/stock/receive-batch', jsonInit('POST', payload));
}

export function createStockTransfer(formData: FormData): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/stock/transfers', { method: 'POST', body: formData });
}

export function getStockTransferDetail(docNo: string): Promise<BranchTransferDetailView> {
  return apiFetch<BranchTransferDetailView>(
    `/api/stock/transfers/${encodeURIComponent(docNo)}`
  );
}

export function createStockReturn(formData: FormData): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/stock/returns', { method: 'POST', body: formData });
}

// ----------------------------------------------------------------------
// Settings / backup / notifications
// ----------------------------------------------------------------------

export function createMasterData(payload: CreateMasterDataPayload): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/master-data', jsonInit('POST', payload));
}

export function createAsset(payload: CreateAssetPayload): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/assets', jsonInit('POST', payload));
}

export function createPmPlan(payload: CreatePmPlanPayload): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/pm-plans', jsonInit('POST', payload));
}

export function generateDuePmTickets(): Promise<{
  ok: boolean;
  error: string;
  count: number;
  created: { planId: string; ticketNo: string; nextDue: string }[];
}> {
  return apiFetch('/api/pm-plans/generate-due', { method: 'POST' });
}

export function saveManpowerSettings(payload: SaveManpowerSettingsPayload): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/settings/manpower', jsonInit('PUT', payload));
}

export function saveLineReportSnapshot(
  payload: SaveLineReportSnapshotPayload
): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/reports/line-snapshot', jsonInit('POST', payload));
}

export function createNasToken(name: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/nas-tokens', jsonInit('POST', { name }));
}

export function revokeNasToken(tokenId: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(`/api/nas-tokens/${encodeURIComponent(tokenId)}`, {
    method: 'DELETE',
  });
}

export function refreshNasTokens(): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/nas-tokens/refresh', { method: 'POST' });
}

export function getMyNotifications(): Promise<NotificationItem[]> {
  return apiFetch<NotificationItem[]>('/api/notifications');
}

export function markNotificationRead(notificationId: string): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'POST' }
  );
}

export function markAllNotificationsRead(): Promise<ActionResultLike> {
  return apiFetch<ActionResultLike>('/api/notifications/read-all', { method: 'POST' });
}
