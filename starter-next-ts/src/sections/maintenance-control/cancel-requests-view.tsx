'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { McToastMessage } from './toast-message';
import type { CancelRequestItem, CancelRequestStatus } from './mock-data';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { DataGrid } from '@mui/x-data-grid';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';

import { toastError } from './toast-message';
import { McToast } from './components/mc-toast';
import { PillTabs } from './components/pill-tabs';
import { McPageShell } from './components/mc-shell';
import { StatusPill } from './components/status-legend';
import { canApproveCancelRequests } from './permissions';
import { useMcCurrentUser } from './context/current-user-context';
import { rejectCancelRequest, approveCancelRequest } from './api-client';
import { useMcConfirm, cancelReviewConfirm } from './components/mc-confirm';
import {
  mcCardSx,
  MC_COLORS,
  mcDataGridSx,
  TICKET_STATUS_META,
  mcDataGridLocaleText,
} from './theme';

// ----------------------------------------------------------------------

const DECISION_META: Record<CancelRequestStatus, { label: string; bg: string; color: string }> = {
  pending: { label: 'รอพิจารณา', bg: '#fef3c7', color: '#92400e' },
  approved: { label: 'อนุมัติแล้ว', bg: '#fee2e2', color: '#b42318' },
  rejected: { label: 'ไม่อนุมัติ', bg: '#e0f2fe', color: '#0369a1' },
};

type Filter = 'pending' | 'all';

export function CancelRequestsView({ initialRequests }: { initialRequests: CancelRequestItem[] }) {
  const router = useRouter();
  const currentUser = useMcCurrentUser();
  const canApprove = canApproveCancelRequests(currentUser);
  const [requests, setRequests] = useState(initialRequests);
  const [filter, setFilter] = useState<Filter>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<McToastMessage | null>(null);
  const { askConfirm, confirmDialog } = useMcConfirm();

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const shown = filter === 'pending' ? requests.filter((r) => r.status === 'pending') : requests;

  const askReview = (row: CancelRequestItem, decision: 'approve' | 'reject') =>
    askConfirm({
      ...cancelReviewConfirm(decision, { ...row, issue: row.ticketIssue }),
      onConfirm: () => review(row, decision),
    });

  const review = async (row: CancelRequestItem, decision: 'approve' | 'reject') => {
    if (busyId) return;
    setBusyId(row.id);
    try {
      const res =
        decision === 'approve'
          ? await approveCancelRequest(row.id)
          : await rejectCancelRequest(row.id);
      if (!res.ok) {
        setToast(toastError(res.error));
        return;
      }
      setRequests((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, ...res.request, ticketStatus: res.status } : r))
      );
      setToast(
        decision === 'approve'
          ? `อนุมัติยกเลิกใบงาน ${row.ticketNo} แล้ว`
          : `ไม่อนุมัติคำขอ ใบงาน ${row.ticketNo} กลับไปดำเนินการซ่อมต่อ`
      );
      router.refresh();
    } catch (err) {
      setToast(toastError(err instanceof Error ? err.message : 'บันทึกผลการพิจารณาไม่สำเร็จ'));
    } finally {
      setBusyId(null);
    }
  };

  const columns: GridColDef<CancelRequestItem>[] = [
    {
      field: 'ticketNo',
      headerName: 'เลขที่ใบงาน',
      flex: 0.9,
      minWidth: 130,
      renderCell: ({ row }) => (
        <Box
          component="a"
          href={`${paths.dashboard.maintenanceControl.tracking}?ticket=${encodeURIComponent(row.ticketNo)}`}
          sx={{ fontWeight: 800, color: MC_COLORS.greenDark, textDecoration: 'none' }}
        >
          {row.ticketNo}
        </Box>
      ),
    },
    {
      field: 'ticketIssue',
      headerName: 'ปัญหา / สถานะใบงาน',
      flex: 1.5,
      minWidth: 200,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0, py: 1 }}>
          <Typography noWrap sx={{ fontWeight: 700, fontSize: 13.5 }}>
            {row.ticketIssue}
          </Typography>
          <StatusPill status={row.ticketStatus} />
        </Box>
      ),
    },
    {
      field: 'requestedByName',
      headerName: 'ผู้ขอ',
      flex: 1,
      minWidth: 140,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 700, fontSize: 13.5 }}>
            {row.requestedByName}
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
            {row.requestedAt}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'reason',
      headerName: 'เหตุผล',
      flex: 1.5,
      minWidth: 180,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 13.5, whiteSpace: 'normal', lineHeight: 1.4 }}>
            {row.reason}
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
            ก่อนพัก: {TICKET_STATUS_META[row.previousStatus].label}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'status',
      headerName: 'ผลพิจารณา',
      flex: 1,
      minWidth: 140,
      renderCell: ({ row }) => {
        const meta = DECISION_META[row.status];
        return (
          <Box sx={{ minWidth: 0 }}>
            <Box
              component="span"
              sx={{
                display: 'inline-block',
                px: 1.25,
                py: 0.25,
                borderRadius: 99,
                fontSize: 12.5,
                fontWeight: 700,
                bgcolor: meta.bg,
                color: meta.color,
              }}
            >
              {meta.label}
            </Box>
            {row.reviewedByName && (
              <Typography
                variant="caption"
                component="div"
                sx={{ color: MC_COLORS.textMuted, mt: 0.25 }}
              >
                {row.reviewedByName} · {row.reviewedAt}
              </Typography>
            )}
          </Box>
        );
      },
    },
    ...(canApprove
      ? [
          {
            field: 'actions',
            headerName: 'ดำเนินการ',
            flex: 1.1,
            minWidth: 190,
            sortable: false,
            renderCell: ({ row }) =>
              row.status === 'pending' ? (
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    disabled={Boolean(busyId)}
                    onClick={() => askReview(row, 'approve')}
                    sx={{
                      borderRadius: '10px',
                      fontWeight: 700,
                      px: 2,
                      bgcolor: MC_COLORS.greenMid,
                      color: '#ffffff',
                      '&:hover': { bgcolor: MC_COLORS.greenPrimary },
                    }}
                  >
                    อนุมัติ
                  </Button>
                  <Button
                    size="small"
                    disabled={Boolean(busyId)}
                    onClick={() => askReview(row, 'reject')}
                    sx={{
                      borderRadius: '10px',
                      fontWeight: 700,
                      px: 2,
                      bgcolor: '#b42318',
                      color: '#ffffff',
                      '&:hover': { bgcolor: '#971b12' },
                    }}
                  >
                    ไม่อนุมัติ
                  </Button>
                </Stack>
              ) : (
                <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                  พิจารณาแล้ว
                </Typography>
              ),
          } satisfies GridColDef<CancelRequestItem>,
        ]
      : []),
  ];

  return (
    <McPageShell
      title="คำขอยกเลิกใบงาน"
      subtitle={
        canApprove
          ? 'พิจารณาคำขอยกเลิกใบงานจากช่างผู้ซ่อม'
          : 'ดูคำขอยกเลิกใบงาน (อนุมัติ/ไม่อนุมัติได้เฉพาะ Admin)'
      }
    >
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between"
          sx={{ p: 2.25 }}
        >
          <PillTabs<Filter>
            aria-label="เลือกคำขอ"
            value={filter}
            onChange={setFilter}
            options={[
              { key: 'pending', label: `รอพิจารณา (${pendingCount})`, icon: 'mc:clock' },
              { key: 'all', label: `ทั้งหมด (${requests.length})`, icon: 'mc:list' },
            ]}
          />
          {!canApprove && (
            <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
              บัญชีนี้ดูได้อย่างเดียว
            </Typography>
          )}
        </Stack>

        <DataGrid
          rows={shown}
          columns={columns}
          getRowId={(row) => row.id}
          autoHeight
          getRowHeight={() => 'auto'}
          disableRowSelectionOnClick
          showToolbar={false}
          columnHeaderHeight={44}
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
          sx={{ ...mcDataGridSx, '& .MuiDataGrid-cell': { py: 1 } }}
          localeText={{
            ...mcDataGridLocaleText,
            noRowsLabel: filter === 'pending' ? 'ไม่มีคำขอที่รอพิจารณา' : 'ยังไม่มีคำขอยกเลิกใบงาน',
          }}
        />
      </Box>

      {confirmDialog}
      <McToast message={toast} onClose={() => setToast(null)} />
    </McPageShell>
  );
}
