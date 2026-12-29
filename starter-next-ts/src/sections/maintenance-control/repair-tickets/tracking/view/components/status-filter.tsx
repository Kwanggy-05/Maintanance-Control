import type { RepairTicket } from '../../../../mock-data';
import type { StatusFilterValue } from '../../../shared/utils';

import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';

import { inGroup } from '../../../shared/utils';
import { MC_COLORS, TICKET_STATUS_META } from '../../../../theme';

// ----------------------------------------------------------------------

type Props = {
  tickets: RepairTicket[];
  groups: { key: StatusFilterValue; label: string }[];
  value: StatusFilterValue;
  onChange: (value: StatusFilterValue) => void;
};

export function StatusFilter({ tickets, groups, value, onChange }: Props) {
  const chips = [{ key: 'all' as const, label: 'ทุกสถานะ' }, ...groups].map((chip) => ({
    ...chip,
    count: tickets.filter((t) => inGroup(t, chip.key)).length,
  }));

  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {chips.map((chip) => {
        const active = value === chip.key;
        const meta = chip.key === 'all' || chip.key === 'open' ? null : TICKET_STATUS_META[chip.key];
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
              bgcolor: meta?.bgColor ?? MC_COLORS.neutralSoft,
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
