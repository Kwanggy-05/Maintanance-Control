import type { RepairTicket } from '../../../../mock-data';

import Grid from '@mui/material/Grid';

import { isOpen } from '../../../shared/utils';
import { McKpiTile } from '../../../../components/mc-ui';
import { canHandleTickets } from '../../../../permissions';
import { useMcCurrentUser } from '../../../../context/current-user-context';

// ----------------------------------------------------------------------

type Props = {
  tickets: RepairTicket[];
  /** Shows the open tickets a card counts. */
  onCardClick: (scope: 'all' | 'repairing' | 'reported') => void;
};

export function TrackingKpis({ tickets, onCardClick }: Props) {
  const user = useMcCurrentUser();
  const userId = user && String(user.id);
  const open = tickets.filter(isOpen);
  const myQueue = open.filter((t) => userId && t.technicianId === userId).length;

  const cards = [
    {
      scope: 'all' as const,
      label: 'คิวงานคงเหลือทั้งหมด',
      value: open.length,
      hint: 'งาน',
      icon: 'solar:bill-list-bold-duotone' as const,
    },
    // Only people who repair have a queue; for others it said "all closed" next to their open tickets.
    ...(canHandleTickets(user)
      ? [
          {
            scope: 'repairing' as const,
            label: 'งานที่คุณรับซ่อม',
            value: myQueue || 'ไม่มีงานค้าง',
            hint: myQueue ? 'งาน' : 'งานที่รับซ่อมปิดครบแล้ว',
            icon: 'solar:clock-circle-bold' as const,
            highlight: true,
          },
        ]
      : []),
    {
      scope: 'reported' as const,
      label: 'ใบงานของคุณที่ยังเปิด',
      value: open.filter((t) => userId && t.reporterId === userId).length,
      hint: 'งาน',
      icon: 'solar:check-circle-bold' as const,
    },
  ];

  return (
    <Grid container spacing={2} sx={{ mb: 2 }}>
      {cards.map((card) => (
        <Grid key={card.label} size={{ xs: 12, sm: 12 / cards.length }}>
          <McKpiTile
            label={card.label}
            value={card.value}
            hint={card.hint}
            icon={card.icon}
            highlight={'highlight' in card}
            onClick={() => onCardClick(card.scope)}
          />
        </Grid>
      ))}
    </Grid>
  );
}
