'use client';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { usePathname } from 'src/routes/hooks';

import { navGroupTitle } from 'src/layouts/nav-config-dashboard';

import { MC_COLORS } from '../theme';
import { mcUserRoleLabel } from '../permissions';
import { useMcCurrentUser } from '../context/current-user-context';

// ----------------------------------------------------------------------

export function McBrandBadge({ compact = false }: { compact?: boolean }) {
  return (
    <Box
      component="img"
      src="/logo/global-logo.png"
      alt="Global House"
      sx={{
        width: compact ? 96 : 120,
        height: 'auto',
        display: 'block',
        borderRadius: '8px',
        flexShrink: 0,
        userSelect: 'none',
        boxShadow: '0 2px 6px rgba(6, 61, 34, 0.16)',
      }}
    />
  );
}

// ----------------------------------------------------------------------

type McPageShellProps = {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  hideHeader?: boolean;
};

export function McPageShell({
  title,
  subtitle,
  children,
  hideHeader = false,
}: McPageShellProps) {
  const currentUser = useMcCurrentUser();
  const groupTitle = navGroupTitle(usePathname());

  return (
    <Box
      sx={{
        bgcolor: MC_COLORS.pageBg,
        minHeight: 'calc(100vh - var(--layout-header-desktop-height))',
        px: { xs: 1.5, md: 3.5 },
        py: { xs: 2, md: 3 },
      }}
    >
      {!hideHeader && (
        <Box
          sx={{
            mb: { xs: 1.75, md: 2.5 },
            pb: { xs: 1.5, md: 2 },
            borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.25}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
          >
            <Box sx={{ minWidth: 0 }}>
              {groupTitle && groupTitle !== title && (
                <Typography
                  variant="caption"
                  sx={{ display: 'block', fontWeight: 700, color: MC_COLORS.greenMid }}
                >
                  {groupTitle}
                </Typography>
              )}
              <Typography
                component="h1"
                variant="h4"
                sx={{
                  fontWeight: 800,
                  color: MC_COLORS.textPrimary,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.25,
                  fontSize: { xs: 20, md: 26 },
                }}
              >
                {title}
              </Typography>
              {subtitle && (
                <Typography
                  variant="body2"
                  sx={{ color: MC_COLORS.textSecondary, mt: 0.25, lineHeight: 1.45 }}
                >
                  {subtitle}
                </Typography>
              )}
            </Box>

            <Box
              sx={{
                bgcolor: MC_COLORS.greenSoft,
                border: `1px solid ${MC_COLORS.greenBorder}`,
                color: MC_COLORS.greenText,
                px: 1.5,
                py: 0.5,
                borderRadius: 99,
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {mcUserRoleLabel(currentUser)}
            </Box>
          </Stack>
        </Box>
      )}

      {children}
    </Box>
  );
}
