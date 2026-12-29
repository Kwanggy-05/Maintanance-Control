import type { Manpower } from '../types';
import type { RealtimeReportState } from './use-realtime-report';

import { useState } from 'react';

import Box from '@mui/material/Box';
import InputBase from '@mui/material/InputBase';

import { MC_COLORS } from '../theme';
import { canEditManpower } from '../permissions';
import { useMcCurrentUser } from '../context/current-user-context';

// ----------------------------------------------------------------------

type Props = {
  report: RealtimeReportState;
  team: keyof Manpower;
  label: string;
};

/** The headcount of a team. Only those who may save it can type in it. */
export function ManpowerField({ report, team, label }: Props) {
  const canEdit = canEditManpower(useMcCurrentUser());
  const value = report.manpower[team];
  // What is being typed. It may be empty for a moment, which is not a headcount.
  const [typed, setTyped] = useState<string | null>(null);

  if (!canEdit) return <>กำลังพล {value} คน</>;

  return (
    <Box component="label" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
      กำลังพล
      <InputBase
        type="number"
        value={typed ?? value}
        inputProps={{ min: 1, max: 99, 'aria-label': label }}
        onChange={(event) => {
          setTyped(event.target.value);
          const count = Number(event.target.value);
          if (Number.isInteger(count) && count >= 1 && count <= 99) {
            report.changeManpower({ [team]: count });
          }
        }}
        onBlur={() => {
          setTyped(null);
          void report.saveManpower();
        }}
        sx={{
          width: 56,
          height: 30,
          px: 0.75,
          fontSize: 13,
          fontWeight: 700,
          borderRadius: '8px',
          bgcolor: MC_COLORS.cardBg,
          border: `1px solid ${MC_COLORS.inputBorder}`,
          '&.Mui-focused': { borderColor: MC_COLORS.greenPrimary },
        }}
      />
      คน
    </Box>
  );
}
