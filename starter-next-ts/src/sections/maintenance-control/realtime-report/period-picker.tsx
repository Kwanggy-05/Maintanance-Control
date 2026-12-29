import type { RealtimeReportState } from './use-realtime-report';

import { ThaiDatePicker } from 'src/components/thai-date-picker';

import { mcInputSx } from '../theme';

// ----------------------------------------------------------------------

type Props = {
  report: RealtimeReportState;
  /** Class of a phone input. Without it the fields are MUI ones with a label. */
  className?: string;
};

/** The dates that belong to the chosen period. A year is picked from a list by the caller. */
export function PeriodDates({ report, className }: Props) {
  const { filters, changeFilters } = report;
  const field = (key: 'date' | 'month' | 'from' | 'to', label: string, clearable = false) => (
    <ThaiDatePicker
      mode={key === 'month' ? 'month' : 'date'}
      label={className ? undefined : label}
      aria-label={label}
      className={className}
      clearable={clearable}
      value={filters[key]}
      onChange={(value) => changeFilters({ [key]: value })}
      sx={{ ...mcInputSx, width: 170 }}
    />
  );
  if (filters.period === 'daily') return field('date', 'วันที่');
  if (filters.period === 'monthly') return field('month', 'เดือน');
  if (filters.period === 'range') {
    return (
      <>
        {field('from', 'จากวันที่', true)}
        {field('to', 'ถึงวันที่', true)}
      </>
    );
  }
  return null;
}
