import type { StatusGroup } from '../../../shared/utils';
import type { RepairTicket } from '../../../../mock-data';

import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';

import { countByGroup } from '../../../shared/utils';
import { MC_COLORS, TICKET_STATUS_META } from '../../../../theme';

// ----------------------------------------------------------------------

type Props = {
  tickets: RepairTicket[];
  groups: { key: StatusGroup; label: string }[];
  value: StatusGroup | 'all';
  onChange: (value: StatusGroup | 'all') => void;
};

export function StatusFilter({ tickets, groups, value, onChange }: Props) {
  const counts = countByGroup(tickets);
  const chips = [
    { key: 'all' as const, label: 'ทุกสถานะ', count: tickets.length },
    ...groups.map((g) => ({ ...g, count: counts[g.key] })),
  ];

  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {chips.map((chip) => {
        const active = value === chip.key;
        const meta = chip.key === 'all' ? null : TICKET_STATUS_META[chip.key];
        return (
          <Button
            key={chip.key}
            size="small"
            aria-pressed={active}
            onClick={() => onChange(chip.key)}
            sx={{
              px: 1.75,
              py: 0.5,
              borderRadius: 99,
              fontWeight: 700,
              bgcolor: meta?.bgColor ?? '#eef2f0',
              color: meta?.textColor ?? MC_COLORS.textPrimary,
              border: `1.5px solid ${active ? MC_COLORS.greenDark : 'transparent'}`,
            }}
          >
            {chip.label} {chip.count}
          </Button>
        );
      })}
    </Stack>
  );
}
