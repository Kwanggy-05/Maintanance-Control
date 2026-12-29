import type { IconifyProps } from 'src/components/iconify';
import type { ReportExport, RealtimeReportState } from './use-realtime-report';

import { useState } from 'react';

import Menu from '@mui/material/Menu';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListSubheader from '@mui/material/ListSubheader';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS, mcPrimaryBtnSx } from '../theme';
import { sectionText, formatThaiMonth } from '../report-export/report-format';

// ----------------------------------------------------------------------

type Props = {
  report: RealtimeReportState;
  fullWidth?: boolean;
};

/** Every file this page can make, with what each one covers. */
export function ReportExportMenu({ report, fullWidth }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { filters, exporting, runExport } = report;
  const count = `${report.report.kpi.total} งาน ตามตัวกรองที่เลือก`;
  const isMonthly = filters.period === 'monthly' && Boolean(filters.month);
  const month = isMonthly
    ? `${formatThaiMonth(filters.month)} · ${sectionText(filters.section)}`
    : 'เลือกช่วงเวลาแบบรายเดือนก่อน';

  const item = (
    kind: ReportExport,
    icon: IconifyProps['icon'],
    label: string,
    detail: string,
    disabled = false
  ) => (
    <MenuItem
      key={kind}
      disabled={disabled}
      onClick={() => {
        setAnchor(null);
        void runExport(kind);
      }}
      sx={{ py: 1 }}
    >
      <ListItemIcon sx={{ color: MC_COLORS.greenPrimary }}>
        <Iconify icon={icon} width={20} />
      </ListItemIcon>
      <ListItemText
        primary={label}
        secondary={detail}
        slotProps={{
          primary: { sx: { fontSize: 14, fontWeight: 700 } },
          secondary: { sx: { fontSize: 12, color: MC_COLORS.textSecondary } },
        }}
      />
    </MenuItem>
  );

  const heading = (text: string) => (
    <ListSubheader
      key={text}
      sx={{ fontSize: 12, fontWeight: 700, lineHeight: 2.6, color: MC_COLORS.textSecondary }}
    >
      {text}
    </ListSubheader>
  );

  return (
    <>
      <Button
        fullWidth={fullWidth}
        disabled={exporting}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        startIcon={<Iconify icon="solar:download-bold" width={18} />}
        endIcon={<Iconify icon="eva:arrow-ios-downward-fill" width={16} />}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ ...mcPrimaryBtnSx, minHeight: 40, whiteSpace: 'nowrap' }}
      >
        {exporting ? 'กำลังสร้างไฟล์...' : 'ส่งออก'}
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 0.5, width: 320, maxWidth: 1 } } }}
      >
        {heading('รายการใบงาน')}
        {item('pdf', 'solar:file-text-bold', 'PDF พร้อมรูปภาพ', count)}
        {item('png', 'solar:gallery-wide-bold', 'รูปภาพสรุป (PNG)', count)}
        {item('excel', 'solar:bill-list-bold', 'Excel (.xlsx)', count)}
        {heading('สรุปสำหรับผู้บริหาร (ทุกสถานะและทุกประเภทงาน)')}
        {item('monthly', 'solar:calendar-date-bold', 'สรุปประจำเดือน (PNG)', month, !isMonthly)}
        {item('dashboard', 'solar:monitor-bold', 'Dashboard ผู้บริหาร (PNG)', month, !isMonthly)}
        {item('line', 'solar:copy-bold', 'คัดลอกข้อความส่ง LINE', 'ข้อความในช่องสรุป KPI')}
      </Menu>
    </>
  );
}
