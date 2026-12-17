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

import { McPageShell } from './components/mc-shell';
import { StatusLegend } from './components/status-legend';
import { McTicketTable } from './components/ticket-table';
import { TicketDetailModal } from './components/ticket-detail-modal';
import { mcCardSx, MC_COLORS, type TicketStatus, TICKET_STATUS_META } from './theme';

// ----------------------------------------------------------------------

const STATUS_FILTER_ORDER: TicketStatus[] = [
  'waiting',
  'accepted',
  'repairing',
  'waiting_parts',
  'waiting_vendor',
  'done',
  'closed',
  'cancelled',
];

export function AcceptJobView({ initialTickets }: { initialTickets: RepairTicket[] }) {
  const [tickets, setTickets] = useState<RepairTicket[]>(initialTickets);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selected, setSelected] = useState<RepairTicket | null>(null);

  const activeTickets = useMemo(
    () => tickets.filter((t) => t.status !== 'closed' && t.status !== 'cancelled'),
    [tickets]
  );

  const filtered = useMemo(
    () =>
      tickets.filter((t) => {
        const matchStatus =
          statusFilter === 'all'
            ? t.status !== 'closed' && t.status !== 'cancelled'
            : t.status === statusFilter;
        const matchSection = sectionFilter === 'all' || t.section === sectionFilter;
        const matchCat = categoryFilter === 'all' || t.category === categoryFilter;
        const q = search.trim().toLowerCase();
        const matchQ =
          !q ||
          t.id.toLowerCase().includes(q) ||
          t.issue.toLowerCase().includes(q) ||
          t.reporterName.toLowerCase().includes(q);
        return matchStatus && matchSection && matchCat && matchQ;
      }),
    [tickets, search, statusFilter, sectionFilter, categoryFilter]
  );

  const kpis = [
    {
      label: 'รอรับงาน',
      value: activeTickets.filter((t) => t.status === 'waiting').length,
    },
    {
      label: 'งานที่รับแล้ว',
      value: activeTickets.filter((t) => t.status === 'accepted' || t.status === 'repairing').length,
    },
    {
      label: 'รออะไหล่',
      value: activeTickets.filter((t) => t.status === 'waiting_parts').length,
    },
    {
      label: 'เกิน 2 วัน',
      value: activeTickets.filter((t) => t.durationHours > 48).length,
    },
  ];

  const handleTicketUpdated = (updated: RepairTicket) => {
    setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setSelected(updated);
  };

  return (
    <McPageShell
      title="รับงานซ่อม"
      subtitle="รับใบแจ้งซ่อมใหม่และอัปเดตสถานะจนปิดงาน"
    >
      <StatusLegend />

      {/* 4 KPI cards matching 03.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {kpis.map((item) => (
          <Grid key={item.label} size={{ xs: 6, md: 3 }}>
            <Box sx={{ ...mcCardSx, p: 2.5 }}>
              <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                {item.label}
              </Typography>
              <Typography
                variant="h3"
                sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 0.75, lineHeight: 1.1 }}
              >
                {item.value}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack
          direction={{ xs: 'column', xl: 'row' }}
          spacing={1.5}
          alignItems={{ xs: 'stretch', xl: 'center' }}
          sx={{ p: 2.25 }}
        >
          <TextField
            size="small"
            fullWidth
            placeholder="ค้นหาเลขใบงาน ปัญหา หรือผู้แจ้ง"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '12px', bgcolor: '#fbfcfb' } }}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }}>
            <Select
              size="small"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={{ minWidth: 140, borderRadius: '12px' }}
            >
              <MenuItem value="all">ทุกสถานะ</MenuItem>
              {STATUS_FILTER_ORDER.map((s) => (
                <MenuItem key={s} value={s}>
                  {TICKET_STATUS_META[s].label}
                </MenuItem>
              ))}
            </Select>
            <Select
              size="small"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              sx={{ minWidth: 185, borderRadius: '12px' }}
            >
              <MenuItem value="all">รวมทั้งแผนกเทคนิค</MenuItem>
              <MenuItem value="งานซ่อมบำรุงเทคนิค">งานซ่อมบำรุงเทคนิค</MenuItem>
              <MenuItem value="งานซ่อมบำรุง ASRS">งานซ่อมบำรุง ASRS</MenuItem>
            </Select>
            <Select
              size="small"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              sx={{ minWidth: 150, borderRadius: '12px' }}
            >
              <MenuItem value="all">ทุกประเภทงาน</MenuItem>
              <MenuItem value="งานซ่อมบำรุงทั่วไป">งานซ่อมบำรุงทั่วไป</MenuItem>
              <MenuItem value="งานไอที">งานไอที</MenuItem>
              <MenuItem value="งานสาธารณูปโภค">งานสาธารณูปโภค</MenuItem>
              <MenuItem value="งานไฟฟ้า">งานไฟฟ้า</MenuItem>
              <MenuItem value="งานซ่อม ASRS">งานซ่อม ASRS</MenuItem>
              <MenuItem value="งานซ่อม ASRS">งาน PM ASRS</MenuItem>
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
