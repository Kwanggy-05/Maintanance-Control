import type {
  NasTokenItem,
  RepairTicket,
  MemberAccount,
  SparePartItem,
  StockMovement,
  MasterDataItem,
  CancelRequestItem,
  MaterialRequestItem,
} from './mock-data';
import type {
  TvReport,
  JobReport,
  AuditLogItem,
  BackupSummary,
  SettingsAsset,
  HistoryReport,
  SettingsPmPlan,
  OverviewReport,
  RealtimeReport,
  StockReportData,
  IntelligenceData,
  StockReportFilters,
  MemberSectionOption,
  BranchIssueInitialData,
} from './types';

import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

import { apiServerFetch, getCurrentUserServer } from 'src/lib/api-server';

import { reportPath } from './report-path';
import { isAdmin, canAccessMcPath } from './permissions';

export { getCurrentUserServer };

/** Any signed-in account that may open this Maintenance Control path. */
export async function requirePageAccess(path: string) {
  const user = await getCurrentUserServer();
  if (!user) redirect('/auth/jwt/sign-in');
  if (!canAccessMcPath(user, path)) redirect(paths.dashboard.maintenanceControl.tracking);
  return user;
}

/** Admin-only pages redirect everyone else back to the tracking page. */
export async function requireAdminPage() {
  const user = await getCurrentUserServer();
  if (!user) redirect('/auth/jwt/sign-in');
  if (!isAdmin(user)) redirect(paths.dashboard.maintenanceControl.tracking);
  return user;
}

const jsonInit = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export function getTickets(): Promise<RepairTicket[]> {
  return apiServerFetch<RepairTicket[]>('/api/tickets');
}

export function getMemberSections(): Promise<MemberSectionOption[]> {
  return apiServerFetch<MemberSectionOption[]>('/api/members/sections');
}

export function getMembers(): Promise<MemberAccount[]> {
  return apiServerFetch<MemberAccount[]>('/api/members');
}

export function getSpareParts(): Promise<SparePartItem[]> {
  return apiServerFetch<SparePartItem[]>('/api/spare-parts');
}

export function getStockMovements(): Promise<StockMovement[]> {
  return apiServerFetch<StockMovement[]>('/api/stock-movements');
}

export function getCancelRequests(): Promise<CancelRequestItem[]> {
  return apiServerFetch<CancelRequestItem[]>('/api/cancel-requests');
}

export function getMaterialRequests(): Promise<MaterialRequestItem[]> {
  return apiServerFetch<MaterialRequestItem[]>('/api/material-requests');
}

export function getMasterData(): Promise<MasterDataItem[]> {
  return apiServerFetch<MasterDataItem[]>('/api/master-data');
}

export function getAssetsForSettings(): Promise<SettingsAsset[]> {
  return apiServerFetch<SettingsAsset[]>('/api/assets');
}

export function getPmPlans(): Promise<SettingsPmPlan[]> {
  return apiServerFetch<SettingsPmPlan[]>('/api/pm-plans');
}

export function getAuditLogs(): Promise<AuditLogItem[]> {
  return apiServerFetch<AuditLogItem[]>('/api/audit-logs');
}

export function getNasTokens(): Promise<NasTokenItem[]> {
  return apiServerFetch<NasTokenItem[]>('/api/nas-tokens');
}

export function getBackupSummary(): Promise<BackupSummary> {
  return apiServerFetch<BackupSummary>('/api/backup/summary');
}

export function getIntelligenceData(): Promise<IntelligenceData> {
  return apiServerFetch<IntelligenceData>('/api/intelligence');
}

export function getOverviewReport(): Promise<OverviewReport> {
  return apiServerFetch<OverviewReport>(reportPath('overview'));
}

export function getTvReport(): Promise<TvReport> {
  return apiServerFetch<TvReport>(reportPath('tv'));
}

export function getRealtimeReport(month: string): Promise<RealtimeReport> {
  return apiServerFetch<RealtimeReport>(reportPath('realtime', { month }));
}

export function getJobReport(): Promise<JobReport> {
  return apiServerFetch<JobReport>(reportPath('jobs'));
}

export function getHistoryReport(): Promise<HistoryReport> {
  return apiServerFetch<HistoryReport>(reportPath('history'));
}

export function getStockReport(filters: StockReportFilters): Promise<StockReportData> {
  return apiServerFetch<StockReportData>('/api/reports/stock', jsonInit(filters));
}

export function getBranchIssueInitialData(): Promise<BranchIssueInitialData> {
  return apiServerFetch<BranchIssueInitialData>('/api/branch-issue');
}

export function getAppSetting<T>(key: string, fallback: T): Promise<T> {
  const query = `key=${encodeURIComponent(key)}&fallback=${encodeURIComponent(JSON.stringify(fallback))}`;
  return apiServerFetch<T>(`/api/settings/app?${query}`);
}

export function getDbStatus(): Promise<{ connected: boolean }> {
  return apiServerFetch<{ connected: boolean }>('/api/maintenance-control/db-status');
}
