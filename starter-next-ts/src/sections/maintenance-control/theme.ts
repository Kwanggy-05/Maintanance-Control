import type { Theme, SxProps } from '@mui/material/styles';

// ----------------------------------------------------------------------

/**
 * Design tokens for every Maintenance Control screen. Pick a color from here instead of
 * writing a hex value in a view. The phone stylesheet (mobile/mobile-ui.module.css) repeats
 * the shared ones as CSS variables; tests/design-tokens.test.mts keeps the two in step.
 */
export const MC_COLORS = {
  greenDark: '#063d22',
  greenPrimary: '#0b4f2d',
  greenHover: '#083f23',
  greenMid: '#136b3f',
  greenSoft: '#eaf2ed',
  greenTableHead: '#e5efe9',
  greenBorder: '#cfe0d6',
  greenText: '#145234',

  yellowPrimary: '#f7be16',
  yellowHover: '#e5ae09',
  yellowSoft: '#fff7d6',
  yellowBorder: '#f0cf5b',
  yellowText: '#6f5100',
  /** Barely yellow: background of a highlighted card or the active row. */
  yellowTint: '#fffdf5',
  /** Icons on a yellow background. */
  yellowDeep: '#b88200',
  /** Text on `yellowPrimary`. */
  onYellow: '#1b1600',

  purpleSoft: '#f4f0fd',
  purpleBorder: '#ddd0fa',
  purpleText: '#5b36a8',

  pageBg: '#f6f8f6',
  cardBg: '#ffffff',
  cardBorder: '#e2e8e4',
  /** Panel nested in a white card, and row hover. */
  surfaceSoft: '#f8fbf9',
  /** Greenish section that groups several fields. */
  surfaceTint: '#f3f8f4',
  /** Neutral chips, placeholders and thin dividers. */
  neutralSoft: '#eef2f0',
  /** Unfilled part of a progress bar or ring. */
  track: '#e5ebe7',
  inputBorder: '#cddad1',
  inputBorderHover: '#9fb9ac',
  disabledBg: '#e3efe7',
  disabledText: '#2f5543',
  textPrimary: '#102419',
  textSecondary: '#5b6f64',
  textMuted: '#7f9288',

  // Meaning colors: text or solid fill, then the matching soft background.
  danger: '#b91c1c',
  dangerDark: '#991b1b',
  dangerSoft: '#fee2e2',
  dangerBorder: '#fecaca',
  success: '#15803d',
  successSoft: '#dcfce7',
  info: '#1d4ed8',
  infoSoft: '#dbeafe',
  orange: '#c2410c',
  orangeSoft: '#ffedd5',
  warning: '#b45309',

  overdueBg: '#fdeeee',
  overdueBorder: '#f5cdcd',

  tvBg: '#0b1411',
  tvCard: '#121d18',
  tvBorder: '#23382e',
  tvRed: '#f87171',
  tvGreen: '#4ade80',
  tvBlue: '#60a5fa',
  tvYellow: '#fbbf24',
} as const;

export type TicketStatus =
  | 'waiting'
  | 'accepted'
  | 'repairing'
  | 'waiting_parts'
  | 'waiting_vendor'
  | 'done'
  | 'need_replace'
  | 'waiting_inspect'
  | 'pending_cancel'
  | 'closed'
  | 'cancelled';

export const TICKET_STATUS_META: Record<
  TicketStatus,
  {
    label: string;
    dotColor: string;
    bgColor: string;
    textColor: string;
    borderColor: string;
  }
> = {
  waiting: {
    label: 'รอช่างรับ',
    dotColor: '#f59e0b',
    bgColor: '#fef3c7',
    textColor: '#92400e',
    borderColor: '#fde68a',
  },
  accepted: {
    label: 'รับงาน',
    dotColor: '#3b82f6',
    bgColor: '#dbeafe',
    textColor: '#1d4ed8',
    borderColor: '#bfdbfe',
  },
  repairing: {
    label: 'อยู่ระหว่างการดำเนินการซ่อม',
    dotColor: '#0ea5e9',
    bgColor: '#e0f2fe',
    textColor: '#0369a1',
    borderColor: '#bae6fd',
  },
  waiting_parts: {
    label: 'รออะไหล่',
    dotColor: '#ea580c',
    bgColor: '#ffedd5',
    textColor: '#c2410c',
    borderColor: '#fed7aa',
  },
  waiting_vendor: {
    label: 'ประสานงานผู้รับเหมาภายนอก',
    dotColor: '#8b5cf6',
    bgColor: '#ede9fe',
    textColor: '#6d28d9',
    borderColor: '#ddd6fe',
  },
  done: {
    label: 'ดำเนินการซ่อมเรียบร้อย',
    dotColor: '#10b981',
    bgColor: '#d1fae5',
    textColor: '#047857',
    borderColor: '#a7f3d0',
  },
  need_replace: {
    label: 'ต้องเปลี่ยนใหม่',
    dotColor: '#e11d48',
    bgColor: '#ffe4e6',
    textColor: '#be123c',
    borderColor: '#fecdd3',
  },
  waiting_inspect: {
    label: 'รอตรวจรับ',
    dotColor: '#14b8a6',
    bgColor: '#ccfbf1',
    textColor: '#0f766e',
    borderColor: '#99f6e4',
  },
  pending_cancel: {
    label: 'รออนุมัติยกเลิก',
    dotColor: '#dc2626',
    bgColor: '#fee2e2',
    textColor: '#b42318',
    borderColor: '#fecaca',
  },
  closed: {
    label: 'ปิดงาน',
    dotColor: '#16a34a',
    bgColor: '#dcfce7',
    textColor: '#15803d',
    borderColor: '#bbf7d0',
  },
  cancelled: {
    label: 'ยกเลิกงาน',
    dotColor: '#64748b',
    bgColor: '#f1f5f9',
    textColor: '#475569',
    borderColor: '#e2e8f0',
  },
};

// Status-group colors shared by overview summaries and charts.
export const MC_SEGMENT_COLORS = {
  waiting: '#fbbf24',
  repairing: '#60a5fa',
  waiting_parts: '#fb923c',
  waiting_inspect: '#2dd4bf',
  pending_cancel: '#f87171',
  closed: '#4ade80',
  cancelled: '#94a3b8',
} as const;

export const mcCardSx: SxProps<Theme> = {
  bgcolor: MC_COLORS.cardBg,
  borderRadius: '16px',
  border: `1px solid ${MC_COLORS.cardBorder}`,
  boxShadow: '0 4px 16px rgba(10, 48, 28, 0.04)',
};

// Lighter surface nested inside a card (form groups, read-only info, sub-panels).
export const mcPanelSx: SxProps<Theme> = {
  bgcolor: MC_COLORS.surfaceSoft,
  borderRadius: '12px',
  border: `1px solid ${MC_COLORS.cardBorder}`,
};

export const mcPrimaryBtnSx: SxProps<Theme> = {
  bgcolor: MC_COLORS.yellowPrimary,
  color: MC_COLORS.onYellow,
  fontWeight: 700,
  borderRadius: '12px',
  boxShadow: 'none',
  px: 2.5,
  py: 1,
  '&:hover': {
    bgcolor: MC_COLORS.yellowHover,
    boxShadow: '0 4px 12px rgba(247, 190, 22, 0.28)',
  },
};

export const mcDarkBtnSx: SxProps<Theme> = {
  bgcolor: MC_COLORS.greenPrimary,
  color: '#ffffff',
  fontWeight: 700,
  borderRadius: '12px',
  boxShadow: 'none',
  px: 2.5,
  py: 1,
  '&:hover': {
    bgcolor: MC_COLORS.greenHover,
    boxShadow: 'none',
  },
};

export const mcOutlinedBtnSx: SxProps<Theme> = {
  bgcolor: '#ffffff',
  color: MC_COLORS.textPrimary,
  fontWeight: 600,
  borderRadius: '12px',
  border: `1px solid ${MC_COLORS.cardBorder}`,
  px: 2,
  py: 0.9,
  '&:hover': {
    bgcolor: MC_COLORS.greenSoft,
    borderColor: MC_COLORS.greenBorder,
  },
};

/** Outlined text field or autocomplete in a form or filter bar. */
export const mcInputSx: SxProps<Theme> = {
  '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: MC_COLORS.cardBg },
};

/** The same look for a `Select`, which is its own outlined input. */
export const mcSelectSx: SxProps<Theme> = {
  borderRadius: '10px',
  bgcolor: MC_COLORS.cardBg,
};

export const mcDataGridSx: SxProps<Theme> = {
  border: 0,
  borderRadius: 0,
  bgcolor: 'transparent',
  fontFamily: 'inherit',
  '& .MuiDataGrid-columnHeaders': {
    bgcolor: MC_COLORS.surfaceTint,
    borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
  },
  '& .MuiDataGrid-columnHeader': {
    px: 1.75,
    fontSize: 12.5,
    fontWeight: 700,
    color: MC_COLORS.textPrimary,
    outline: 'none',
  },
  '& .MuiDataGrid-columnHeader:focus, & .MuiDataGrid-columnHeader:focus-within': {
    outline: 'none',
  },
  '& .MuiDataGrid-columnHeaderTitle': {
    fontWeight: 700,
    fontSize: 12.5,
    color: MC_COLORS.textPrimary,
    whiteSpace: 'normal',
    lineHeight: 1.3,
  },
  '& .MuiDataGrid-columnSeparator': {
    display: 'none',
  },
  '& .MuiDataGrid-cell': {
    px: 1.75,
    py: 1,
    borderTop: `1px solid ${MC_COLORS.cardBorder}`,
    color: MC_COLORS.textPrimary,
    fontSize: 13,
    lineHeight: 1.4,
    display: 'flex',
    alignItems: 'center',
    minWidth: 0,
    outline: 'none',
  },
  /** For a column whose text is long or a date with time: wraps instead of being cut off. */
  '& .MuiDataGrid-cell.mc-cell-wrap': {
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
  },
  '& .MuiDataGrid-cell--textLeft': {
    justifyContent: 'flex-start',
    textAlign: 'left',
  },
  '& .MuiDataGrid-cell--textCenter': {
    justifyContent: 'center',
    textAlign: 'center',
  },
  '& .MuiDataGrid-cell--textRight': {
    justifyContent: 'flex-end',
    textAlign: 'right',
  },
  '& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within': {
    outline: 'none',
  },
  '& .MuiDataGrid-row': {
    bgcolor: '#ffffff',
  },
  '& .MuiDataGrid-row:hover': {
    bgcolor: MC_COLORS.surfaceSoft,
  },
  '& .MuiDataGrid-row.mc-row-danger': {
    bgcolor: MC_COLORS.overdueBg,
  },
  '& .MuiDataGrid-row.mc-row-danger:hover': {
    bgcolor: '#fce4e4',
  },
  '& .MuiDataGrid-row.mc-row-interactive': {
    cursor: 'pointer',
  },
  '& .MuiDataGrid-footerContainer': {
    minHeight: 44,
    borderTop: `1px dashed ${MC_COLORS.cardBorder}`,
    bgcolor: MC_COLORS.surfaceSoft,
    color: MC_COLORS.textSecondary,
  },
  '& .MuiTablePagination-toolbar': {
    minHeight: 44,
    pl: 1.5,
    pr: 1,
  },
  '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
    fontSize: 12.5,
    color: MC_COLORS.textSecondary,
  },
  '& .MuiDataGrid-overlay': {
    bgcolor: 'rgba(255, 255, 255, 0.72)',
    color: MC_COLORS.textMuted,
    fontSize: 13,
    fontWeight: 600,
  },
};

export const mcDataGridLocaleText = {
  noRowsLabel: 'ไม่พบข้อมูล',
  noResultsOverlayLabel: 'ไม่พบข้อมูลที่ค้นหา',
  paginationRowsPerPage: 'แถวต่อหน้า:',
  paginationDisplayedRows: ({ from, to, count }: { from: number; to: number; count: number }) =>
    `${from}–${to} จาก ${count !== -1 ? count : `มากกว่า ${to}`}`,
};
