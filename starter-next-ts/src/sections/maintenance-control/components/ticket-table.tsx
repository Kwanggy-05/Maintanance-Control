'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { RepairTicket } from '../mock-data';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { DataGrid } from '@mui/x-data-grid';
import Typography from '@mui/material/Typography';

import { StatusPill } from './status-legend';
import { isOpen } from '../repair-tickets/shared/utils';
import { useMcCurrentUser } from '../context/current-user-context';
import { canAssignTickets, canHandleTickets } from '../permissions';
import {
  MC_COLORS,
  mcDataGridSx,
  mcOutlinedBtnSx,
  mcDataGridLocaleText,
} from '../theme';

// ----------------------------------------------------------------------

type TicketTableProps = {
  tickets: RepairTicket[];
  onAction: (ticket: RepairTicket) => void;
};

export function McTicketTable({ tickets, onAction }: TicketTableProps) {
  const user = useMcCurrentUser();
  const canHandle = canHandleTickets(user);
  const canAssign = canAssignTickets(user);

  const columns: GridColDef<RepairTicket>[] = [
    {
      field: 'id',
      headerName: 'เลขที่งาน / วันที่',
      flex: 1.9,
      minWidth: 176,
      renderCell: ({ row }) => {
        const showOverdue = Boolean(row.carriedOver) && row.status !== 'closed' && row.status !== 'cancelled';
        return (
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 14, color: MC_COLORS.greenDark }}>
              {row.id}
            </Typography>
            {showOverdue && (
              <Box
                sx={{
                  display: 'inline-block',
                  mt: 0.5,
                  px: 1,
                  py: 0.25,
                  borderRadius: 99,
                  bgcolor: MC_COLORS.overdueBadge,
                  color: '#ffffff',
                  fontSize: 10.5,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                งานค้างยกมาจากเดือนก่อน
              </Box>
            )}
            <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textMuted, mt: 0.5 }}>
              {row.createdShort}
            </Typography>
          </Box>
        );
      },
    },
    {
      field: 'queueNo',
      headerName: 'คิวปัจจุบัน',
      flex: 0.94,
      minWidth: 92,
      sortable: false,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              px: 1.5,
              py: 0.5,
              borderRadius: 99,
              bgcolor: row.queueNo ? MC_COLORS.greenSoft : '#eef1ef',
              color: row.queueNo ? MC_COLORS.greenText : MC_COLORS.textSecondary,
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {row.queueNo ? `คิว ${row.queueNo}` : 'ปิดคิว'}
          </Box>
          {!row.queueNo && (
            <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textMuted, mt: 0.4 }}>
              ปิดงานแล้ว
            </Typography>
          )}
        </Box>
      ),
    },
    {
      field: 'reporterName',
      headerName: 'ผู้แจ้ง',
      flex: 1.39,
      minWidth: 112,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: MC_COLORS.textPrimary }}>
            {row.reporterName}
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            {row.reporterDept}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'category',
      headerName: 'ประเภทงาน',
      flex: 1.86,
      minWidth: 152,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Box
            sx={{
              display: 'inline-block',
              px: 1.25,
              py: 0.35,
              borderRadius: 99,
              bgcolor: '#edf6f0',
              border: `1px solid ${MC_COLORS.greenBorder}`,
              color: MC_COLORS.greenText,
              fontSize: 11.5,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {row.category}
          </Box>
          <Typography
            variant="caption"
            title={row.section}
            sx={{ display: 'block', color: MC_COLORS.textSecondary, mt: 0.4, lineHeight: 1.35 }}
          >
            {row.section}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'issue',
      headerName: 'ปัญหาที่พบ',
      flex: 2.47,
      minWidth: 188,
      renderCell: ({ row }) => (
        <Typography
          title={row.issue}
          sx={{
            fontWeight: 600,
            fontSize: 13.5,
            color: MC_COLORS.textPrimary,
            lineHeight: 1.4,
            width: '100%',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
          }}
        >
          {row.issue}
        </Typography>
      ),
    },
    {
      field: 'location',
      headerName: 'สถานที่',
      flex: 1.53,
      minWidth: 140,
      renderCell: ({ row }) => (
        <Typography
          title={row.location || '-'}
          sx={{
            fontSize: 13,
            lineHeight: 1.4,
            color: MC_COLORS.textSecondary,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            overflowWrap: 'anywhere',
          }}
        >
          {row.location || '-'}
        </Typography>
      ),
    },
    {
      field: 'durationText',
      headerName: 'ระยะเวลา',
      flex: 1.22,
      minWidth: 114,
      sortable: false,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: MC_COLORS.textPrimary, whiteSpace: 'nowrap' }}>
          {row.durationText}
        </Typography>
      ),
    },
    {
      field: 'status',
      headerName: 'สถานะ',
      flex: 2.29,
      minWidth: 160,
      sortable: false,
      renderCell: ({ row }) => (
        <Stack spacing={0.5} alignItems="flex-start" sx={{ minWidth: 0 }}>
          <StatusPill status={row.status} wrap />
          {row.status === 'closed' && row.closerName && (
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, pl: 0.25 }}>
              ผู้ปิดงาน {row.closerName}
            </Typography>
          )}
        </Stack>
      ),
    },
    {
      field: 'actions',
      headerName: 'ดำเนินการ',
      flex: 1.23,
      minWidth: 118,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: ({ row }) => {
        const canAct = isOpen(row) && (canHandle || canAssign);
        return canAct ? (
          <Button
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onAction(row);
            }}
            sx={{
              bgcolor: MC_COLORS.yellowSoft,
              border: `1px solid ${MC_COLORS.yellowBorder}`,
              color: MC_COLORS.yellowText,
              fontWeight: 700,
              borderRadius: '10px',
              px: 1.75,
              py: 0.75,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: '#ffefc2' },
            }}
          >
            {canHandle ? (row.status === 'waiting' ? 'รับงาน' : 'อัปเดตงาน') : 'มอบหมาย'}
          </Button>
        ) : (
          <Button
            size="small"
            variant="outlined"
            onClick={(e) => {
              e.stopPropagation();
              onAction(row);
            }}
            sx={{ ...mcOutlinedBtnSx, px: 1.75, py: 0.65, whiteSpace: 'nowrap' }}
          >
            ดูสถานะ
          </Button>
        );
      },
    },
  ];

  return (
    <DataGrid
      rows={tickets}
      columns={columns}
      getRowId={(row) => row.id}
      autoHeight
      disableRowSelectionOnClick
      showToolbar={false}
      rowHeight={88}
      columnHeaderHeight={46}
      pageSizeOptions={[10, 25, 50]}
      initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
      onRowClick={(params) => onAction(params.row)}
      getRowClassName={({ row }) => {
        const overdue = Boolean(row.carriedOver) && row.status !== 'closed' && row.status !== 'cancelled';
        return `${overdue ? 'mc-row-danger ' : ''}mc-row-interactive`;
      }}
      sx={mcDataGridSx}
      localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ไม่พบใบแจ้งซ่อมตามเงื่อนไขที่เลือก' }}
    />
  );
}
