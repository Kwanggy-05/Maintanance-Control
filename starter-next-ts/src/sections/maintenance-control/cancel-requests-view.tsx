'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { McToastMessage } from './toast-message';
import type { IconifyName } from 'src/components/iconify';
import type { CancelRequestItem, CancelRequestStatus } from './mock-data';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { DataGrid } from '@mui/x-data-grid';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';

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
import { PhoneEmpty, PhonePager, PhoneSegments } from './components/phone-parts';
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
  approved: { label: 'อนุมัติแล้ว', bg: MC_COLORS.dangerSoft, color: MC_COLORS.danger },
  rejected: { label: 'ไม่อนุมัติ', bg: '#e0f2fe', color: '#0369a1' },
};

type Filter = 'pending' | 'all';

const CARDS_PER_PAGE = 10;

const ticketHref = (ticketNo: string) =>
  `${paths.dashboard.maintenanceControl.tracking}?ticket=${encodeURIComponent(ticketNo)}`;

function DecisionPill({ status }: { status: CancelRequestStatus }) {
  const meta = DECISION_META[status];
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-block',
        flexShrink: 0,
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
  );
}

export function CancelRequestsView({ initialRequests }: { initialRequests: CancelRequestItem[] }) {
  const router = useRouter();
  const currentUser = useMcCurrentUser();
  const canApprove = canApproveCancelRequests(currentUser);
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const [requests, setRequests] = useState(initialRequests);
  const [filter, setFilter] = useState<Filter>('pending');
  const [cardPage, setCardPage] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<McToastMessage | null>(null);
  const { askConfirm, confirmDialog } = useMcConfirm();

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const shown = filter === 'pending' ? requests.filter((r) => r.status === 'pending') : requests;
  const emptyLabel = filter === 'pending' ? 'ไม่มีคำขอที่รอพิจารณา' : 'ยังไม่มีคำขอยกเลิกใบงาน';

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

  const filterOptions: { key: Filter; label: string; icon: IconifyName }[] = [
    { key: 'pending', label: `รอพิจารณา (${pendingCount})`, icon: 'mc:clock' },
    { key: 'all', label: `ทั้งหมด (${requests.length})`, icon: 'mc:list' },
  ];

  const viewOnlyNote = !canApprove && (
    <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
      บัญชีนี้ดูได้อย่างเดียว
    </Typography>
  );

  const renderReviewButtons = (row: CancelRequestItem) => {
    const buttonSx = {
      borderRadius: '10px',
      fontWeight: 700,
      px: 2,
      color: '#ffffff',
      ...(isPhone && { flex: 1, minHeight: 44 }),
    };
    return (
      <Stack direction="row" spacing={1}>
        <Button
          size="small"
          disabled={Boolean(busyId)}
          onClick={() => askReview(row, 'approve')}
          sx={{
            ...buttonSx,
            bgcolor: MC_COLORS.greenMid,
            '&:hover': { bgcolor: MC_COLORS.greenPrimary },
          }}
        >
          อนุมัติ
        </Button>
        <Button
          size="small"
          disabled={Boolean(busyId)}
          onClick={() => askReview(row, 'reject')}
          sx={{ ...buttonSx, bgcolor: MC_COLORS.danger, '&:hover': { bgcolor: MC_COLORS.dangerDark } }}
        >
          ไม่อนุมัติ
        </Button>
      </Stack>
    );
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
          href={ticketHref(row.ticketNo)}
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
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <DecisionPill status={row.status} />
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
      ),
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
                renderReviewButtons(row)
              ) : (
                <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                  พิจารณาแล้ว
                </Typography>
              ),
          } satisfies GridColDef<CancelRequestItem>,
        ]
      : []),
  ];

  const renderPhoneList = () => {
    const page = Math.min(cardPage, Math.max(0, Math.ceil(shown.length / CARDS_PER_PAGE) - 1));
    const lineSx = { fontSize: 13, color: MC_COLORS.textSecondary, overflowWrap: 'anywhere' };

    return (
      <>
        <PhoneSegments<Filter>
          value={filter}
          options={filterOptions}
          onChange={(key) => {
            setFilter(key);
            setCardPage(0);
          }}
        />
        {viewOnlyNote && <Box sx={{ mb: 1.25 }}>{viewOnlyNote}</Box>}
        {shown.length === 0 && <PhoneEmpty icon="mc:file">{emptyLabel}</PhoneEmpty>}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>
          {shown.slice(page * CARDS_PER_PAGE, (page + 1) * CARDS_PER_PAGE).map((row) => (
            <Box key={row.id} component="article" sx={{ ...mcCardSx, p: 1.5 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                <Box
                  component="a"
                  href={ticketHref(row.ticketNo)}
                  sx={{ py: 0.5, fontWeight: 800, color: MC_COLORS.greenDark, textDecoration: 'none' }}
                >
                  {row.ticketNo}
                </Box>
                <DecisionPill status={row.status} />
              </Stack>
              <Typography sx={{ my: 0.5, fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>
                {row.ticketIssue}
              </Typography>
              <StatusPill status={row.ticketStatus} />

              <Box sx={{ my: 1.25, p: 1.25, borderRadius: '12px', bgcolor: MC_COLORS.surfaceSoft }}>
                <Typography sx={{ fontSize: 12, color: MC_COLORS.textMuted }}>เหตุผล</Typography>
                <Typography sx={{ fontSize: 14, lineHeight: 1.45, overflowWrap: 'anywhere' }}>
                  {row.reason}
                </Typography>
              </Box>

              <Typography sx={lineSx}>
                ผู้ขอ: <b>{row.requestedByName}</b> · {row.requestedAt}
              </Typography>
              <Typography sx={lineSx}>
                ก่อนพัก: {TICKET_STATUS_META[row.previousStatus].label}
              </Typography>
              {row.reviewedByName && (
                <Typography sx={lineSx}>
                  ผู้พิจารณา: {row.reviewedByName} · {row.reviewedAt}
                </Typography>
              )}

              {canApprove && row.status === 'pending' && (
                <Box sx={{ mt: 1.25 }}>{renderReviewButtons(row)}</Box>
              )}
            </Box>
          ))}
        </Box>
        <PhonePager
          count={shown.length}
          page={page}
          perPage={CARDS_PER_PAGE}
          onChange={setCardPage}
        />
      </>
    );
  };

  return (
    <McPageShell
      title="คำขอยกเลิกใบงาน"
      subtitle={
        canApprove
          ? 'พิจารณาคำขอยกเลิกใบงานจากช่างผู้ซ่อม'
          : 'ดูคำขอยกเลิกใบงาน (อนุมัติ/ไม่อนุมัติได้เฉพาะ Admin)'
      }
    >
      {isPhone ? (
        renderPhoneList()
      ) : (
        <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            justifyContent="space-between"
            sx={{ p: 2.25 }}
          >
            <PillTabs<Filter>
              aria-label="เลือกคำขอ"
              value={filter}
              onChange={setFilter}
              options={filterOptions}
            />
            {viewOnlyNote}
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
            localeText={{ ...mcDataGridLocaleText, noRowsLabel: emptyLabel }}
          />
        </Box>
      )}

      {confirmDialog}
      <McToast message={toast} onClose={() => setToast(null)} />
    </McPageShell>
  );
}
