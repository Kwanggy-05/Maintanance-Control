'use client';

import type { RepairTicket } from './mock-data';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { McPageShell } from './components/mc-shell';
import { StatusLegend } from './components/status-legend';
import { McTicketTable } from './components/ticket-table';
import { TicketDetailModal } from './components/ticket-detail-modal';
import { mcCardSx, MC_COLORS, type TicketStatus, TICKET_STATUS_META } from './theme';

// ----------------------------------------------------------------------

export function TrackingView({ initialTickets }: { initialTickets: RepairTicket[] }) {
  const [tickets, setTickets] = useState<RepairTicket[]>(initialTickets);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selected, setSelected] = useState<RepairTicket | null>(null);

  const openTickets = useMemo(
    () => tickets.filter((t) => t.status !== 'closed' && t.status !== 'cancelled'),
    [tickets]
  );

  const filtered = useMemo(
    () =>
      openTickets.filter((t) => {
        const matchStatus = statusFilter === 'all' || t.status === statusFilter;
        const q = search.trim().toLowerCase();
        const matchQuery =
          !q ||
          t.id.toLowerCase().includes(q) ||
          t.issue.toLowerCase().includes(q) ||
          t.reporterName.toLowerCase().includes(q);
        return matchStatus && matchQuery;
      }),
    [openTickets, search, statusFilter]
  );

  const handleTicketUpdated = (updated: RepairTicket) => {
    setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setSelected(updated);
  };

  return (
    <McPageShell
      title="ใบแจ้งซ่อมทั้งหมด"
      subtitle="ค้นหาและติดตามสถานะใบแจ้งซ่อมล่าสุด"
    >
      <StatusLegend />

      {/* 3 KPI Cards matching 01.png */}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: '14px',
                bgcolor: MC_COLORS.greenSoft,
                color: MC_COLORS.greenPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Iconify icon="solar:bill-list-bold-duotone" width={24} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                คิวงานคงเหลือทั้งหมด
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, lineHeight: 1.15 }}>
                {openTickets.length}
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                งาน
              </Typography>
            </Box>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Box
            sx={{
              ...mcCardSx,
              p: 2.5,
              borderColor: MC_COLORS.yellowPrimary,
              borderWidth: '1.5px',
              bgcolor: '#fffdf5',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: '14px',
                bgcolor: MC_COLORS.yellowSoft,
                color: '#b88200',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Iconify icon="solar:clock-circle-bold" width={24} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                คิวใบงานของคุณ
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, lineHeight: 1.25 }}>
                ไม่มีงานค้าง
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                งานของคุณปิดครบแล้ว
              </Typography>
            </Box>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: '14px',
                bgcolor: MC_COLORS.greenSoft,
                color: MC_COLORS.greenPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Iconify icon="solar:check-circle-bold" width={24} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                ใบงานของคุณที่ยังเปิด
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, lineHeight: 1.15 }}>
                0
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                งาน
              </Typography>
            </Box>
          </Box>
        </Grid>
      </Grid>

      {/* Info strip */}
      <Box
        sx={{
          px: 2,
          py: 1.1,
          mb: 2,
          borderRadius: '10px',
          bgcolor: '#e9f2ec',
          border: `1px solid ${MC_COLORS.greenBorder}`,
          color: MC_COLORS.textSecondary,
          fontSize: 12.5,
          fontWeight: 500,
        }}
      >
        ระบบเรียงคิวตามวัน-เวลาแจ้งก่อนหลัง และเลื่อนคิวให้อัตโนมัติเมื่องานปิดหรือถูกยกเลิก
      </Box>

      {/* Table card */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
          sx={{ p: 2.25 }}
        >
          <TextField
            size="small"
            fullWidth
            placeholder="ค้นหาเลขใบงาน ปัญหา หรือผู้แจ้ง"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{
              maxWidth: { md: 640 },
              '& .MuiOutlinedInput-root': { borderRadius: '12px', bgcolor: '#fbfcfb' },
            }}
          />

          <Stack direction="row" spacing={1.5} alignItems="center">
            <Select
              size="small"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={{ minWidth: 160, borderRadius: '12px', bgcolor: '#ffffff' }}
            >
              <MenuItem value="all">ทุกสถานะ</MenuItem>
              {(['waiting', 'accepted', 'repairing', 'waiting_parts'] as TicketStatus[]).map((s) => (
                <MenuItem key={s} value={s}>
                  {TICKET_STATUS_META[s].label}
                </MenuItem>
              ))}
            </Select>
            <Typography
              variant="caption"
              sx={{ color: MC_COLORS.greenText, fontWeight: 700, whiteSpace: 'nowrap' }}
            >
              • อัปเดตคิวทุก 15 วินาที
            </Typography>
          </Stack>
        </Stack>

        <McTicketTable tickets={filtered} actionLabel="อัปเดตงาน" onAction={setSelected} />
      </Box>

      <TicketDetailModal
        ticket={selected}
        onClose={() => setSelected(null)}
        onUpdated={handleTicketUpdated}
      />
      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
