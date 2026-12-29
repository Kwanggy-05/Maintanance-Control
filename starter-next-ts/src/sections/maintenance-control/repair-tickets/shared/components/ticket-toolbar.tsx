import type { TicketFilters } from '../utils';
import type { RepairTicket } from '../../../mock-data';

import Stack from '@mui/material/Stack';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';

// ----------------------------------------------------------------------

type Props = {
  /** Every ticket: the choices come from the data, so each one matches something. */
  tickets: RepairTicket[];
  filters: TicketFilters;
  onChange: (filters: TicketFilters) => void;
};

export function TicketToolbar({ tickets, filters, onChange }: Props) {
  const selects = [
    { key: 'section', label: 'ส่วนงาน', all: 'ทุกส่วนงาน' },
    { key: 'category', label: 'ประเภทงาน', all: 'ทุกประเภทงาน' },
  ] as const;

  return (
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ p: 2.25 }}>
      <TextField
        size="small"
        fullWidth
        label="ค้นหา"
        placeholder="เลขใบงาน ปัญหา หรือผู้แจ้ง"
        value={filters.search}
        onChange={(e) => onChange({ ...filters, search: e.target.value })}
        // Without this the label covers the placeholder until the field has focus.
        slotProps={{ inputLabel: { shrink: true } }}
      />
      {selects.map(({ key, label, all }) => (
        <TextField
          key={key}
          select
          size="small"
          label={label}
          value={filters[key]}
          onChange={(e) => onChange({ ...filters, [key]: e.target.value })}
          sx={{ minWidth: { md: 210 } }}
        >
          <MenuItem value="all">{all}</MenuItem>
          {[...new Set<string>(tickets.map((t) => t[key]))].sort().map((value) => (
            <MenuItem key={value} value={value}>
              {value}
            </MenuItem>
          ))}
        </TextField>
      ))}
    </Stack>
  );
}
