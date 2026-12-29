import type { HistoryReport } from '../types';

import { createPortal } from 'react-dom';
import { useState, useEffect } from 'react';

import GlobalStyles from '@mui/material/GlobalStyles';

import { formatBaht } from '../format';
import { MC_COLORS, TICKET_STATUS_META } from '../theme';

// ----------------------------------------------------------------------

const PRINT_STYLES = (
  <GlobalStyles
    styles={{
      '.mc-history-print': { display: 'none' },
      '@media print': {
        '@page': { size: 'A4 landscape', margin: '10mm' },
        'body > *:not(.mc-history-print)': { display: 'none !important' },
        'html, body': { height: 'auto !important', background: '#ffffff !important' },
        '.mc-history-print': {
          display: 'block',
          color: '#000000',
          fontSize: '9pt',
          lineHeight: 1.4,
          printColorAdjust: 'exact',
          WebkitPrintColorAdjust: 'exact',
        },
        '.mc-history-print h1': { margin: 0, fontSize: '15pt' },
        '.mc-history-print p': { margin: '1mm 0 3mm' },
        '.mc-history-print table': { width: '100%', borderCollapse: 'collapse' },
        '.mc-history-print th, .mc-history-print td': {
          padding: '1.2mm 1.6mm',
          textAlign: 'left',
          verticalAlign: 'top',
          overflowWrap: 'anywhere',
          borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
        },
        '.mc-history-print th': { background: MC_COLORS.greenTableHead },
        '.mc-history-print tr': { breakInside: 'avoid' },
        '.mc-history-print .number': { textAlign: 'right', whiteSpace: 'nowrap' },
        '.mc-history-print tfoot': { display: 'table-row-group', fontWeight: 700 },
      },
    }}
  />
);

type Props = {
  report: HistoryReport;
  /** What was searched for and filtered, in words. */
  filterText: string;
};

/**
 * What comes out of the printer instead of the History page: every ticket found, not only the
 * page of the table that is on screen. It sits directly in `body`, next to the hidden app.
 */
export function HistoryPrintSheet({ report, filterText }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const { tickets, costs, closedCount } = report;
  return createPortal(
    <div className="mc-history-print">
      {PRINT_STYLES}
      <h1>รายงานประวัติการซ่อม</h1>
      <p>
        {filterText} · {tickets.length} งาน ปิดแล้ว {closedCount} งาน · พิมพ์เมื่อ{' '}
        {new Date().toLocaleDateString('th-TH')}
      </p>
      <table>
        <thead>
          <tr>
            <th>เลขใบงาน</th>
            <th>วันที่แจ้ง</th>
            <th style={{ width: '26%' }}>อาการ</th>
            <th>ผู้แจ้ง</th>
            <th>ช่าง</th>
            <th>ประเภทงาน</th>
            <th>สถานะ</th>
            <th className="number">อะไหล่รวม VAT</th>
            <th className="number">เพิ่มเติม</th>
            <th className="number">รวม (บาท)</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id}>
              <td style={{ whiteSpace: 'nowrap' }}>{ticket.id}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{ticket.createdAt.split(' ')[0]}</td>
              <td>{ticket.issue}</td>
              <td>{ticket.reporterName}</td>
              <td>{ticket.technicianName}</td>
              <td>{ticket.category}</td>
              <td>{TICKET_STATUS_META[ticket.status].label}</td>
              <td className="number">{formatBaht(ticket.partsCost + ticket.vatCost)}</td>
              <td className="number">{formatBaht(ticket.extraCost)}</td>
              <td className="number">
                {formatBaht(ticket.partsCost + ticket.vatCost + ticket.extraCost)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={7}>รวมทั้งหมด</td>
            <td className="number">{formatBaht(costs.parts + costs.vat)}</td>
            <td className="number">{formatBaht(costs.extra)}</td>
            <td className="number">{formatBaht(costs.total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>,
    document.body
  );
}
