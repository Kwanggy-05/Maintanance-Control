'use client';

import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

// ----------------------------------------------------------------------

/** True below MUI's `md` breakpoint (phones + small tablets). */
export function useIsMobile() {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down('md'), { noSsr: true });
}

export function useIsMobilePortrait() {
  return useMediaQuery('(max-width: 899.95px) and (orientation: portrait)', { noSsr: true });
}
