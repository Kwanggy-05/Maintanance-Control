import type { Theme, SxProps } from '@mui/material/styles';
import type { IconifyName } from 'src/components/iconify';

import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS } from '../theme';

// ----------------------------------------------------------------------

type PillTabsProps<T extends string> = {
  /** `null` when none of the tabs is the current view. */
  value: T | null;
  options: readonly { key: T; label: string; icon: IconifyName; count?: number }[];
  onChange: (key: T) => void;
  'aria-label': string;
  sx?: SxProps<Theme>;
};

/** Capsule of icon tabs: the chosen one is a white pill. Scrolls sideways when space is tight. */
export function PillTabs<T extends string>({
  value,
  options,
  onChange,
  'aria-label': ariaLabel,
  sx,
}: PillTabsProps<T>) {
  return (
    <Box
      role="group"
      aria-label={ariaLabel}
      sx={[
        {
          p: 0.5,
          gap: 0.5,
          display: 'flex',
          width: 'fit-content',
          maxWidth: 1,
          overflowX: 'auto',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          borderRadius: 99,
          bgcolor: MC_COLORS.greenTableHead,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {options.map((item) => {
        const active = value === item.key;
        return (
          <ButtonBase
            key={item.key}
            aria-pressed={active}
            onClick={(event) => {
              // A tab cut off at the edge of a phone slides fully into view.
              event.currentTarget.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
                inline: 'center',
              });
              onChange(item.key);
            }}
            sx={{
              px: 2,
              gap: 1,
              minHeight: 40,
              flexShrink: 0,
              fontSize: 14,
              fontWeight: 700,
              borderRadius: 99,
              whiteSpace: 'nowrap',
              color: active ? MC_COLORS.greenDark : MC_COLORS.textSecondary,
              transition: 'background-color 0.15s, color 0.15s',
              ...(active
                ? { bgcolor: '#ffffff', boxShadow: '0 1px 4px rgba(6, 61, 34, 0.14)' }
                : { '&:hover': { color: MC_COLORS.greenDark, bgcolor: 'rgba(255, 255, 255, 0.5)' } }),
              '&:focus-visible': {
                outline: `2px solid ${MC_COLORS.greenPrimary}`,
                outlineOffset: -2,
              },
            }}
          >
            <Iconify icon={item.icon} width={18} />
            {item.label}
            {item.count !== undefined && (
              <Box
                component="span"
                sx={{
                  px: 0.75,
                  minWidth: 24,
                  fontSize: 12,
                  lineHeight: '20px',
                  borderRadius: 99,
                  textAlign: 'center',
                  color: MC_COLORS.greenText,
                  bgcolor: active ? MC_COLORS.greenSoft : 'rgba(255, 255, 255, 0.7)',
                }}
              >
                {item.count}
              </Box>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
