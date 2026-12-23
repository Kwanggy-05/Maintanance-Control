import type { StatusGroup } from '../../shared/utils';
import type { RepairTicket } from '../../../mock-data';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

import { mcCardSx } from '../../../theme';
import { TrackingKpis } from './components/tracking-kpis';
import { StatusFilter } from './components/status-filter';
import { McTicketTable } from '../../../components/ticket-table';
import { TicketToolbar } from '../../shared/components/ticket-toolbar';
import { useMcCurrentUser } from '../../../context/current-user-context';
import { inGroup, EMPTY_FILTERS, STATUS_GROUPS, filterTickets } from '../../shared/utils';

// ----------------------------------------------------------------------

type Scope = 'all' | 'repairing' | 'reported';

// Jobs a technician has accepted and not finished; the other statuses can never match.
const REPAIRING_GROUPS = STATUS_GROUPS.filter(
  (g) => !['waiting', 'closed', 'cancelled'].includes(g.key)
);

type Props = {
  tickets: RepairTicket[];
  status: StatusGroup | 'all';
  onStatusChange: (status: StatusGroup | 'all') => void;
  onSelect: (ticket: RepairTicket) => void;
};

export function TrackingView({ tickets, status, onStatusChange, onSelect }: Props) {
  const user = useMcCurrentUser();
  const userId = user && String(user.id);
  const [scope, setScope] = useState<Scope>('all');
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const groups = scope === 'repairing' ? REPAIRING_GROUPS : STATUS_GROUPS;
  // A status picked earlier may have no button here; show everything instead of an empty table.
  const shownStatus = groups.some((g) => g.key === status) ? status : 'all';

  const scoped = tickets.filter((t) => {
    if (scope === 'repairing') {
      return userId && t.technicianId === userId && groups.some((g) => inGroup(t, g.key));
    }
    if (scope === 'reported') return userId && t.reporterId === userId;
    return true;
  });
  const searched = filterTickets(scoped, filters);

  return (
    <>
      <TrackingKpis tickets={tickets} />

      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack spacing={1.5} alignItems="flex-start" sx={{ p: 2.25, pb: 0 }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            aria-label="เลือกใบงาน"
            value={scope}
            onChange={(_, next: Scope | null) => next && setScope(next)}
          >
            <ToggleButton value="all">ใบงานทั้งหมด</ToggleButton>
            <ToggleButton value="repairing">งานซ่อมของฉัน</ToggleButton>
            <ToggleButton value="reported">ใบแจ้งของฉัน</ToggleButton>
          </ToggleButtonGroup>
          <StatusFilter
            tickets={searched}
            groups={groups}
            value={shownStatus}
            onChange={onStatusChange}
          />
        </Stack>

        <TicketToolbar tickets={tickets} filters={filters} onChange={setFilters} />

        <McTicketTable
          tickets={searched.filter((t) => inGroup(t, shownStatus))}
          onAction={onSelect}
        />
      </Box>
    </>
  );
}
