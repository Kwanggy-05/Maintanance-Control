'use client';

import type { TextFieldProps } from '@mui/material/TextField';
import type { IconifyName } from 'src/components/iconify';

import { useId, useRef, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Menu from '@mui/material/Menu';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import TablePagination from '@mui/material/TablePagination';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS, mcOutlinedBtnSx, mcDataGridLocaleText } from '../theme';

// Small pieces shared by the phone layouts of the maintenance pages.

// ----------------------------------------------------------------------

export const isLowStock = (part: { stockQty: number; reorderPoint: number }) =>
  part.stockQty <= part.reorderPoint;

export function stockLevel(part: { stockQty: number; reorderPoint: number }) {
  if (part.stockQty <= 0) return { label: 'หมด', tone: 'red' as const, color: '#b91c1c', border: '#fecaca', cardBg: '#fffafa' };
  if (isLowStock(part))
    return { label: 'สต๊อกต่ำ', tone: 'yellow' as const, color: '#b45309', border: MC_COLORS.yellowBorder, cardBg: '#fffdf7' };
  return { label: 'ปกติ', tone: 'green' as const, color: MC_COLORS.greenText, border: MC_COLORS.cardBorder, cardBg: MC_COLORS.cardBg };
}

// ----------------------------------------------------------------------

export function PhoneSegments<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T | null;
  options: readonly { key: T; label: string }[];
  onChange: (key: T) => void;
}) {
  return (
    <Box
      sx={{
        p: 0.5,
        mb: 1.5,
        gap: 0.5,
        display: 'grid',
        borderRadius: '14px',
        bgcolor: MC_COLORS.greenTableHead,
        gridTemplateColumns: `repeat(${options.length}, auto)`,
      }}
    >
      {options.map((item) => {
        const active = value === item.key;
        return (
          <ButtonBase
            key={item.key}
            aria-pressed={active}
            onClick={() => onChange(item.key)}
            sx={{
              px: 0.5,
              minHeight: 44,
              fontSize: 13,
              fontWeight: 700,
              borderRadius: '11px',
              color: active ? MC_COLORS.greenDark : MC_COLORS.textSecondary,
              ...(active && { bgcolor: '#ffffff', boxShadow: '0 1px 4px rgba(6, 61, 34, 0.14)' }),
            }}
          >
            {item.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

// ----------------------------------------------------------------------

export function QtyStepper({
  id,
  value,
  min = 1,
  max = Infinity,
  label = 'จำนวน',
  error,
  disabled,
  onChange,
}: {
  id?: string;
  value: string | number;
  min?: number;
  max?: number;
  label?: string;
  error?: TextFieldProps['error'];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const qty = Math.floor(Number(value)) || 0;
  const step = (next: number) => onChange(String(Math.min(max, Math.max(min, next))));
  const btnSx = { ...mcOutlinedBtnSx, minWidth: 48, minHeight: 48, fontSize: 20 };

  return (
    <Stack direction="row" spacing={1}>
      <Button aria-label={`ลด${label}`} disabled={disabled || qty <= min} onClick={() => step(qty - 1)} sx={btnSx}>
        −
      </Button>
      <TextField
        id={id}
        type="number"
        value={value}
        error={error}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.target.select()}
        slotProps={{
          htmlInput: { min, inputMode: 'numeric', 'aria-label': label, style: { textAlign: 'center' } },
        }}
        sx={{ width: 88, '& .MuiOutlinedInput-root': { height: 48, borderRadius: '11px' } }}
      />
      <Button aria-label={`เพิ่ม${label}`} disabled={disabled || qty >= max} onClick={() => step(qty + 1)} sx={btnSx}>
        +
      </Button>
    </Stack>
  );
}

// ----------------------------------------------------------------------

export function PhonePager({
  count,
  page,
  perPage,
  onChange,
}: {
  count: number;
  page: number;
  perPage: number;
  onChange: (page: number) => void;
}) {
  if (count <= perPage) return null;
  return (
    <TablePagination
      component="div"
      count={count}
      page={page}
      rowsPerPage={perPage}
      rowsPerPageOptions={[]}
      onPageChange={(_, next) => onChange(next)}
      labelDisplayedRows={mcDataGridLocaleText.paginationDisplayedRows}
    />
  );
}

// ----------------------------------------------------------------------

/** Part of the previous chip that stays in view, so the user can go back to it. */
const CHIP_PEEK_PX = 48;

export function PhoneChips<T extends string>({
  value,
  options,
  dropdown = false,
  onChange,
}: {
  value: T | null;
  /** The null key is the "show everything" chip. */
  options: { key: T | null; label: string; count?: number; colors?: { color: string; bgcolor: string } }[];
  /** Adds a button at the right that lists every option. */
  dropdown?: boolean;
  onChange: (key: T | null) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  // Bring the picked chip to the left, so the ones after it come into view.
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector('[aria-pressed="true"]');
    if (!row || !chip) return;
    const offset = chip.getBoundingClientRect().left - row.getBoundingClientRect().left;
    row.scrollTo({ left: row.scrollLeft + offset - CHIP_PEEK_PX });
  }, [value]);

  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.25, ml: -1.5, mr: dropdown ? 0 : -1.5 }}>
      <Stack
        ref={rowRef}
        direction="row"
        spacing={0.75}
        sx={{
          flexGrow: 1,
          minWidth: 0,
          py: 0.25,
          pl: 1.5,
          pr: dropdown ? 0 : 1.5,
          overflowX: 'auto',
          scrollbarWidth: 'none',
          scrollBehavior: 'smooth',
        }}
      >
        {options.map(({ key, label, count, colors }) => {
          const active = key === value;
          const chipColors = colors ?? { color: MC_COLORS.textPrimary, bgcolor: '#eef2f0' };
          return (
            <Chip
              key={key ?? 'all'}
              aria-pressed={active}
              label={
                <>
                  {label}
                  {count !== undefined && (
                    <Box component="span" sx={{ ml: 0.6, fontSize: 11.5 }}>
                      {count}
                    </Box>
                  )}
                </>
              }
              onClick={() => onChange(key)}
              sx={{
                height: 40,
                flexShrink: 0,
                fontWeight: 700,
                borderRadius: 99,
                // && outranks the theme's own chip colors
                '&&, &&:hover': {
                  ...(active && key === null ? { color: '#ffffff', bgcolor: MC_COLORS.greenDark } : chipColors),
                  ...(active && { boxShadow: `inset 0 0 0 2px ${MC_COLORS.greenDark}` }),
                },
              }}
            />
          );
        })}
      </Stack>

      {dropdown && (
        <>
          <IconButton
            aria-label="ดูตัวเลือกทั้งหมด"
            aria-haspopup="menu"
            aria-expanded={!!anchorEl}
            aria-controls={anchorEl ? menuId : undefined}
            onClick={(e) => setAnchorEl(e.currentTarget)}
            sx={{
              width: 44,
              height: 44,
              flexShrink: 0,
              borderRadius: '12px',
              color: MC_COLORS.greenDark,
              bgcolor: MC_COLORS.cardBg,
              border: `1px solid ${MC_COLORS.greenDark}`,
            }}
          >
            <Iconify icon="eva:arrow-ios-downward-fill" />
          </IconButton>
          <Menu
            id={menuId}
            open={!!anchorEl}
            anchorEl={anchorEl}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            {options.map(({ key, label }) => (
              <MenuItem
                key={key ?? 'all'}
                selected={key === value}
                onClick={() => {
                  setAnchorEl(null);
                  onChange(key);
                }}
                sx={{ gap: 3, minHeight: 44, justifyContent: 'space-between' }}
              >
                {label}
                {key === value && <Iconify icon="eva:checkmark-fill" width={18} />}
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
    </Stack>
  );
}

// ----------------------------------------------------------------------

export function PhoneSheet({
  open,
  title,
  subtitle,
  footer,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const titleId = useId();

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-labelledby': titleId,
          sx: { maxHeight: '90%', borderRadius: '20px 20px 0 0' },
        },
      }}
    >
      <Stack direction="row" justifyContent="space-between" spacing={1.5} sx={{ p: 2, pb: 1.5 }}>
        <Box>
          <Typography id={titleId} variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        <IconButton aria-label="ปิด" onClick={onClose} sx={{ width: 44, height: 44 }}>
          <Iconify icon="mingcute:close-line" />
        </IconButton>
      </Stack>
      <Stack spacing={2} sx={{ px: 2, pb: 'calc(16px + env(safe-area-inset-bottom))', overflowY: 'auto' }}>
        {children}
      </Stack>
      {footer && (
        <Stack
          direction="row"
          spacing={1}
          sx={{
            p: 2,
            pb: 'calc(16px + env(safe-area-inset-bottom))',
            borderTop: `1px solid ${MC_COLORS.cardBorder}`,
          }}
        >
          {footer}
        </Stack>
      )}
    </Drawer>
  );
}

// ----------------------------------------------------------------------

export type PhoneTone = 'green' | 'yellow' | 'blue' | 'purple' | 'red' | 'orange' | 'neutral';

const TONES: Record<PhoneTone, { color: string; bgcolor: string; border: string }> = {
  green: { color: MC_COLORS.greenText, bgcolor: MC_COLORS.greenSoft, border: MC_COLORS.greenBorder },
  yellow: { color: MC_COLORS.yellowText, bgcolor: MC_COLORS.yellowSoft, border: MC_COLORS.yellowBorder },
  blue: { color: '#1d4ed8', bgcolor: '#dbeafe', border: '#bfdbfe' },
  purple: { color: MC_COLORS.purpleText, bgcolor: MC_COLORS.purpleSoft, border: MC_COLORS.purpleBorder },
  red: { color: '#b91c1c', bgcolor: '#fee2e2', border: '#fecaca' },
  orange: { color: '#c2410c', bgcolor: '#fff7ed', border: '#fed7aa' },
  neutral: { color: MC_COLORS.textSecondary, bgcolor: '#eef2f0', border: '#e2e8f0' },
};

export function PhonePill({
  tone,
  icon,
  children,
}: {
  tone: PhoneTone;
  icon?: IconifyName;
  children: React.ReactNode;
}) {
  const { border, ...colors } = TONES[tone];
  return (
    <Box
      component="span"
      sx={{
        ...colors,
        px: 1.1,
        py: 0.3,
        gap: 0.5,
        flexShrink: 0,
        fontSize: 12,
        fontWeight: 700,
        borderRadius: 99,
        alignItems: 'center',
        display: 'inline-flex',
        border: `1px solid ${border}`,
      }}
    >
      {icon && <Iconify icon={icon} width={14} />}
      {children}
    </Box>
  );
}

export function PhoneIcon({ icon, tone = 'green', size = 38 }: { icon: IconifyName; tone?: PhoneTone; size?: number }) {
  const { color, bgcolor } = TONES[tone];
  return (
    <Box
      component="span"
      sx={{
        color,
        bgcolor,
        width: size,
        height: size,
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        borderRadius: '11px',
      }}
    >
      <Iconify icon={icon} width={size / 2} />
    </Box>
  );
}

// ----------------------------------------------------------------------

export function PhoneSearch({
  value,
  placeholder,
  label = placeholder,
  onChange,
  ...other
}: {
  value: string;
  placeholder: string;
  label?: string;
  onChange: (value: string) => void;
} & Pick<TextFieldProps, 'id' | 'inputRef' | 'disabled'>) {
  return (
    <TextField
      {...other}
      fullWidth
      type="search"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{
        htmlInput: { 'aria-label': label },
        input: {
          startAdornment: (
            <Iconify icon="mc:search" width={20} sx={{ mr: 1, flexShrink: 0, color: MC_COLORS.textMuted }} />
          ),
        },
      }}
      sx={{ mb: 1.25, '& .MuiOutlinedInput-root': { borderRadius: '12px', bgcolor: '#ffffff' } }}
    />
  );
}

export function PhoneEmpty({ icon = 'mc:search', children }: { icon?: IconifyName; children: React.ReactNode }) {
  return (
    <Stack
      alignItems="center"
      spacing={1}
      sx={{
        p: 3,
        fontSize: 14,
        textAlign: 'center',
        borderRadius: '15px',
        bgcolor: '#f8fbf9',
        color: MC_COLORS.textSecondary,
        border: `1px dashed ${MC_COLORS.greenBorder}`,
      }}
    >
      <PhoneIcon icon={icon} size={44} />
      <span>{children}</span>
    </Stack>
  );
}
