import type { RepairTicket } from '../../../../mock-data';

import Grid from '@mui/material/Grid';

import { isOpen } from '../../../shared/utils';
import { McKpiTile } from '../../../../components/mc-ui';
import { useMcCurrentUser } from '../../../../context/current-user-context';

// ----------------------------------------------------------------------

export function TrackingKpis({ tickets }: { tickets: RepairTicket[] }) {
  const user = useMcCurrentUser();
  const userId = user && String(user.id);
  const open = tickets.filter(isOpen);
  const myQueue = open.filter((t) => userId && t.technicianId === userId).length;

  const cards = [
    {
      label: 'คิวงานคงเหลือทั้งหมด',
      value: open.length,
      hint: 'งาน',
      icon: 'solar:bill-list-bold-duotone' as const,
    },
    {
      label: 'คิวใบงานของคุณ',
      value: myQueue || 'ไม่มีงานค้าง',
      hint: myQueue ? 'งาน' : 'งานของคุณปิดครบแล้ว',
      icon: 'solar:clock-circle-bold' as const,
      highlight: true,
    },
    {
      label: 'ใบงานของคุณที่ยังเปิด',
      value: open.filter((t) => userId && t.reporterId === userId).length,
      hint: 'งาน',
      icon: 'solar:check-circle-bold' as const,
    },
  ];

  return (
    <Grid container spacing={2} sx={{ mb: 2 }}>
      {cards.map((card) => (
        <Grid key={card.label} size={{ xs: 12, sm: 4 }}>
          <McKpiTile
            label={card.label}
            value={card.value}
            hint={card.hint}
            icon={card.icon}
            highlight={card.highlight}
          />
        </Grid>
      ))}
    </Grid>
  );
}
