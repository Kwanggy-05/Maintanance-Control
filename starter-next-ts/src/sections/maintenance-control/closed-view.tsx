'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';

import { INITIAL_TICKETS, type RepairTicket } from './mock-data';
import { mcCardSx } from './theme';
import { McPageShell } from './components/mc-shell';
import { McTicketTable } from './components/ticket-table';
import { TicketDetailModal } from './components/ticket-detail-modal';

// ----------------------------------------------------------------------

export function ClosedJobsView() {
  const [selected, setSelected] = useState<RepairTicket | null>(null);
  const closedTickets = INITIAL_TICKETS.filter((t) => t.status === 'closed');

  return (
    <McPageShell
      title="ปิดงานแล้ว"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <McTicketTable tickets={closedTickets} actionLabel="ดูสถานะ" onAction={setSelected} />
      </Box>

      <TicketDetailModal ticket={selected} onClose={() => setSelected(null)} />
    </McPageShell>
  );
}
