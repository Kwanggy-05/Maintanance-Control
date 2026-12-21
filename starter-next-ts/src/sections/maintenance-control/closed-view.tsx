'use client';

import type { RepairTicket } from './mock-data';

import { useState } from 'react';

import Box from '@mui/material/Box';

import { mcCardSx } from './theme';
import { McPageShell } from './components/mc-shell';
import { McTicketTable } from './components/ticket-table';
import { TicketDetailModal } from './components/ticket-detail-modal';

// ----------------------------------------------------------------------

export function ClosedJobsView({ initialTickets }: { initialTickets: RepairTicket[] }) {
  const [tickets, setTickets] = useState<RepairTicket[]>(initialTickets);
  const [selected, setSelected] = useState<RepairTicket | null>(null);
  const closedTickets = tickets.filter((t) => t.status === 'closed');

  const handleTicketUpdated = (updated: RepairTicket) => {
    setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setSelected(updated);
  };

  return (
    <McPageShell title="ปิดงานแล้ว" subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time">
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <McTicketTable tickets={closedTickets} actionLabel="ดูสถานะ" onAction={setSelected} />
      </Box>

      <TicketDetailModal
        ticket={selected}
        onClose={() => setSelected(null)}
        onUpdated={handleTicketUpdated}
      />
    </McPageShell>
  );
}
