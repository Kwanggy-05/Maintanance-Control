'use client';

import 'dayjs/locale/th';

import type { Dayjs } from 'dayjs';
import type { Theme, SxProps } from '@mui/material/styles';

import dayjs from 'dayjs';
import { useState } from 'react';
import buddhistEra from 'dayjs/plugin/buddhistEra';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Popover from '@mui/material/Popover';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { MultiSectionDigitalClock } from '@mui/x-date-pickers/MultiSectionDigitalClock';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

dayjs.extend(buddhistEra);

/**
 * Day.js adapter that shows every year in Buddhist Era (พ.ศ.).
 * Only formatting changes: values stay ordinary Gregorian dates.
 */
class AdapterDayjsBuddhist extends AdapterDayjs {
  constructor(...args: ConstructorParameters<typeof AdapterDayjs>) {
    super(...args);
    const formatGregorian = this.formatByString;
    this.formatByString = (value, format) => formatGregorian(value, format.replace(/YYYY/g, 'BBBB'));
  }
}

// ----------------------------------------------------------------------

export type ThaiDatePickerMode = 'date' | 'month' | 'datetime';

/** Value shape per mode, same as the native inputs it replaces. */
const VALUE_FORMAT: Record<ThaiDatePickerMode, string> = {
  date: 'YYYY-MM-DD',
  month: 'YYYY-MM',
  datetime: 'YYYY-MM-DDTHH:mm',
};

const DISPLAY_FORMAT: Record<ThaiDatePickerMode, string> = {
  date: 'DD/MM/BBBB',
  month: 'MMMM BBBB',
  datetime: 'DD/MM/BBBB HH:mm',
};

const VALUE_PATTERN: Record<ThaiDatePickerMode, RegExp> = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  month: /^\d{4}-\d{2}$/,
  datetime: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/,
};

function parseValue(mode: ThaiDatePickerMode, value: string): Dayjs | null {
  if (!value || !VALUE_PATTERN[mode].test(value)) return null;
  const parsed = dayjs(mode === 'month' ? `${value}-01` : value);
  return parsed.isValid() ? parsed : null;
}

export function formatThaiPickerValue(mode: ThaiDatePickerMode, value: string) {
  const parsed = parseValue(mode, value);
  return parsed ? parsed.locale('th').format(DISPLAY_FORMAT[mode]) : '';
}

// ----------------------------------------------------------------------

type Props = {
  value: string;
  onChange: (value: string) => void;
  mode?: ThaiDatePickerMode;
  /** Shows a clear button when there is a value. */
  clearable?: boolean;
  disabled?: boolean;
  placeholder?: string;
  label?: string;
  id?: string;
  'aria-label'?: string;
  size?: 'small' | 'medium';
  fullWidth?: boolean;
  sx?: SxProps<Theme>;
  /** Renders a plain <input> with this class instead of a MUI TextField (for the mobile CSS styles). */
  className?: string;
};

export function ThaiDatePicker({
  value,
  onChange,
  mode = 'date',
  clearable,
  disabled,
  placeholder,
  label,
  id,
  'aria-label': ariaLabel,
  size = 'small',
  fullWidth,
  sx,
  className,
}: Props) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState<Dayjs | null>(null);

  const display = formatThaiPickerValue(mode, value);
  const shownPlaceholder =
    placeholder ?? (mode === 'month' ? 'เลือกเดือน' : mode === 'datetime' ? 'วว/ดด/ปปปป ชช:นน' : 'วว/ดด/ปปปป');

  const open = (event: React.SyntheticEvent<HTMLElement>) => {
    if (disabled) return;
    setDraft(parseValue(mode, value) ?? dayjs().second(0).millisecond(0));
    setAnchorEl(event.currentTarget);
  };

  const close = () => setAnchorEl(null);

  const commit = (next: Dayjs | null) => {
    onChange(next ? next.format(VALUE_FORMAT[mode]) : '');
    close();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
      event.preventDefault();
      open(event);
    } else if (clearable && (event.key === 'Backspace' || event.key === 'Delete')) {
      event.preventDefault();
      onChange('');
    }
  };

  const field = className ? (
    <input
      id={id}
      className={className}
      aria-label={ariaLabel ?? label}
      aria-haspopup="dialog"
      readOnly
      disabled={disabled}
      value={display}
      placeholder={shownPlaceholder}
      onClick={open}
      onKeyDown={handleKeyDown}
      style={{ cursor: disabled ? 'default' : 'pointer' }}
    />
  ) : (
    <TextField
      id={id}
      size={size}
      fullWidth={fullWidth}
      label={label}
      disabled={disabled}
      value={display}
      placeholder={shownPlaceholder}
      onClick={open}
      onKeyDown={handleKeyDown}
      sx={[{ '& input': { cursor: disabled ? 'default' : 'pointer' } }, ...(Array.isArray(sx) ? sx : [sx])]}
      slotProps={{
        inputLabel: label ? { shrink: true } : undefined,
        htmlInput: { readOnly: true, 'aria-label': ariaLabel, 'aria-haspopup': 'dialog' },
        input: {
          endAdornment: (
            <InputAdornment position="end" sx={{ gap: 0.25 }}>
              {clearable && value && !disabled && (
                <IconButton
                  size="small"
                  aria-label="ล้างวันที่"
                  onClick={(event) => {
                    event.stopPropagation();
                    onChange('');
                  }}
                  sx={{ p: 0.25 }}
                >
                  <Iconify icon="mingcute:close-line" width={16} />
                </IconButton>
              )}
              <Iconify icon="solar:calendar-date-bold" width={20} sx={{ color: 'text.secondary' }} />
            </InputAdornment>
          ),
        },
      }}
    />
  );

  return (
    <>
      {field}

      <Popover
        open={!!anchorEl}
        anchorEl={anchorEl}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { mt: 0.5, borderRadius: '12px' } } }}
      >
        <LocalizationProvider dateAdapter={AdapterDayjsBuddhist} adapterLocale="th">
          {mode === 'date' && (
            <DateCalendar
              value={draft}
              views={['year', 'day']}
              onChange={(next, selectionState) => {
                if (!next) return;
                setDraft(next);
                if (selectionState === 'finish') commit(next);
              }}
            />
          )}

          {mode === 'month' && (
            <DateCalendar
              value={draft}
              views={['year', 'month']}
              openTo="month"
              onChange={(next, selectionState) => {
                if (!next) return;
                setDraft(next);
                if (selectionState === 'finish') commit(next.startOf('month'));
              }}
            />
          )}

          {mode === 'datetime' && (
            <Box>
              <Stack direction={{ xs: 'column', sm: 'row' }}>
                <DateCalendar
                  value={draft}
                  views={['year', 'day']}
                  onChange={(next) => {
                    if (!next) return;
                    setDraft((prev) =>
                      next.hour(prev?.hour() ?? next.hour()).minute(prev?.minute() ?? next.minute())
                    );
                  }}
                />
                <MultiSectionDigitalClock
                  value={draft}
                  ampm={false}
                  timeSteps={{ minutes: 1 }}
                  onChange={(next) => next && setDraft(next)}
                  sx={{ borderLeft: { sm: '1px solid' }, borderColor: { sm: 'divider' }, maxHeight: 334 }}
                />
              </Stack>
              <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ px: 2, pb: 1.5 }}>
                {clearable && (
                  <Button size="small" color="inherit" onClick={() => commit(null)}>
                    ล้าง
                  </Button>
                )}
                <Button size="small" variant="contained" onClick={() => commit(draft)}>
                  ตกลง
                </Button>
              </Stack>
            </Box>
          )}
        </LocalizationProvider>
      </Popover>
    </>
  );
}
