import type { Theme, SxProps } from '@mui/material/styles';
import type { IconifyProps } from 'src/components/iconify';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { mcCardSx, MC_COLORS } from '../theme';

// ----------------------------------------------------------------------

type McSectionCardProps = {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  sx?: SxProps<Theme>;
  contentSx?: SxProps<Theme>;
};

/** Standard card with an optional title row, used for the main content areas. */
export function McSectionCard({
  title,
  subtitle,
  action,
  children,
  sx,
  contentSx,
}: McSectionCardProps) {
  const hasHeader = Boolean(title || subtitle || action);
  return (
    <Box sx={[{ ...mcCardSx, overflow: 'hidden' }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {hasHeader && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between"
          sx={{ px: { xs: 2, md: 2.5 }, pt: 2, pb: 1.5 }}
        >
          <Box sx={{ minWidth: 0 }}>
            {title && (
              <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
                {title}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {action}
        </Stack>
      )}
      <Box sx={contentSx}>{children}</Box>
    </Box>
  );
}

// ----------------------------------------------------------------------

type McKpiTileProps = {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: IconifyProps['icon'];
  highlight?: boolean;
  /** Makes the whole tile a button. */
  onClick?: () => void;
  sx?: SxProps<Theme>;
};

/** Compact KPI tile shared by dashboard/tracking/report summary rows. */
export function McKpiTile({
  label,
  value,
  hint,
  icon,
  highlight = false,
  onClick,
  sx,
}: McKpiTileProps) {
  return (
    <Box
      {...(onClick && { component: 'button', type: 'button', onClick })}
      sx={[
        {
          ...mcCardSx,
          p: { xs: 1.75, md: 2.25 },
          height: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 1.75,
          ...(highlight && {
            border: `1.5px solid ${MC_COLORS.yellowPrimary}`,
            bgcolor: MC_COLORS.yellowTint,
          }),
          ...(onClick && {
            width: 1,
            font: 'inherit',
            textAlign: 'left',
            cursor: 'pointer',
            transition: 'border-color 0.15s, box-shadow 0.15s',
            '&:hover': {
              borderColor: highlight ? MC_COLORS.yellowDeep : MC_COLORS.greenPrimary,
              boxShadow: '0 6px 18px rgba(16, 60, 40, 0.12)',
            },
            '&:focus-visible': {
              outline: `2px solid ${MC_COLORS.greenPrimary}`,
              outlineOffset: 2,
            },
          }),
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box
        sx={{
          width: 42,
          height: 42,
          flexShrink: 0,
          borderRadius: '12px',
          bgcolor: highlight ? MC_COLORS.yellowSoft : MC_COLORS.greenSoft,
          color: highlight ? MC_COLORS.yellowDeep : MC_COLORS.greenPrimary,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Iconify icon={icon} width={22} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="caption"
          noWrap
          sx={{ display: 'block', color: MC_COLORS.textSecondary, fontWeight: 600 }}
        >
          {label}
        </Typography>
        <Typography
          variant={typeof value === 'number' ? 'h4' : 'h5'}
          sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, lineHeight: 1.2 }}
        >
          {value}
        </Typography>
        {hint && (
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
            {hint}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
