'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { HistoryReport } from './types';
import type { RepairTicket, MaterialRequestItem } from './mock-data';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import { DataGrid } from '@mui/x-data-grid';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { useReport } from './use-report';
import { reportPath } from './report-path';
import { formatBahtWithSign } from './format';
import { McPageShell } from './components/mc-shell';
import { useIsMobile } from './mobile/use-is-mobile';
import { formatFileTimestamp } from './report-export/report-format';
import { HistoryPrintSheet } from './components/history-print-sheet';
import { inGroup, STATUS_GROUPS } from './repair-tickets/shared/utils';
import { HistoryDetailDialog } from './components/history-detail-dialog';
import { s, MobilePageHead, MobileStatusPill } from './mobile/mobile-ui';
import {
  mcCardSx,
  MC_COLORS,
  mcDarkBtnSx,
  mcDataGridSx,
  mcOutlinedBtnSx,
  TICKET_STATUS_META,
  mcDataGridLocaleText,
} from './theme';

// ----------------------------------------------------------------------

const formatBahtShort = (val: number) => `฿${Math.round(val).toLocaleString('th-TH')}`;

/** Long enough not to ask for a report on every key typed. */
const SEARCH_DELAY_MS = 300;

export function HistoryView({
  initialReport,
  initialMaterialRequests,
}: {
  initialReport: HistoryReport;
  initialMaterialRequests: MaterialRequestItem[];
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [rangeMode, setRangeMode] = useState('all');
  const [detailTicket, setDetailTicket] = useState<RepairTicket | null>(null);
  const isMobile = useIsMobile();

  // With no filters the path stays the one the page already loaded.
  const filters: Record<string, string> = {};
  if (search.trim()) filters.search = search.trim();
  if (category !== 'all') filters.category = category;
  if (rangeMode !== 'all') filters.range = rangeMode;
  const {
    data: report,
    loading,
    failed,
  } = useReport(reportPath('history', filters), initialReport, { delayMs: SEARCH_DELAY_MS });
  const { categories, closedCount, replacedPartsQty, costs, monthlyCosts, yearlyCosts } = report;
  const filtered = report.tickets;
  const frequentIssues = report.frequentCategories.map(({ name, count }, idx) => ({
    rank: idx + 1,
    title: name,
    category: 'ประเภทงาน',
    count,
  }));
  let rangeLabel = report.periodLabel;
  if (loading) rangeLabel = 'กำลังค้นหา...';
  if (failed) rangeLabel = 'โหลดข้อมูลไม่สำเร็จ แสดงผลชุดก่อนหน้า';

  const printSheet = (
    <HistoryPrintSheet
      report={report}
      filterText={[
        report.periodLabel,
        category === 'all' ? 'ทุกประเภทงาน' : category,
        search.trim() && `ค้นหา "${search.trim()}"`,
      ]
        .filter(Boolean)
        .join(' · ')}
    />
  );

  const handleExportCsv = () => {
    const headers = [
      'เลขใบงาน',
      'วันที่แจ้ง',
      'อาการ/ปัญหา',
      'ผู้แจ้ง',
      'แผนกผู้แจ้ง',
      'ประเภทงาน',
      'สถานะ',
      'ช่างผู้รับผิดชอบหลัก',
      'ผู้ปฏิบัติงานร่วม',
      'ความเร่งด่วน',
      'วันที่ปิดงาน',
      'ค่าอะไหล่ก่อน VAT',
      'VAT อะไหล่',
      'ค่าอะไหล่รวมซ่อม',
      'ค่าแรง',
      'ค่า Service ภายนอก',
      'ค่าเดินทาง',
      'ค่าผู้รับเหมา',
      'ค่าใช้จ่ายอื่น',
      'ค่าใช้จ่ายเพิ่มเติมรวม',
      'ค่าใช้จ่ายรวมทั้งสิ้น',
      'อะไหล่ที่เปลี่ยน',
    ];

    const rows = filtered.map((row) => {
      const otherExtra = Math.max(
        row.extraCost -
          (row.laborCost ?? 0) -
          (row.externalServiceCost ?? 0) -
          (row.travelCost ?? 0) -
          (row.vendorCost ?? 0),
        0
      );
      const replacedParts = initialMaterialRequests
        .filter((m) => m.jobId === row.id)
        .map((p) => `${p.partName} (${p.partCode}) x ${p.qty} ${p.unit}`)
        .join('; ');

      return [
        row.id,
        row.createdAt,
        row.issue,
        row.reporterName,
        row.reporterDept,
        row.category,
        TICKET_STATUS_META[row.status].label,
        row.technicianName,
        row.workingWith || '',
        row.urgency ?? (row.critical ? 'วิกฤต' : 'ปกติ'),
        row.closedAt || '',
        row.partsCost,
        row.vatCost,
        row.partsCost + row.vatCost,
        row.laborCost ?? 0,
        row.externalServiceCost ?? 0,
        row.travelCost ?? 0,
        row.vendorCost ?? 0,
        otherExtra,
        row.extraCost,
        row.partsCost + row.vatCost + row.extraCost,
        replacedParts,
      ];
    });

    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `maintenance-history-${rangeMode}_${formatFileTimestamp(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const columns: GridColDef<RepairTicket>[] = [
    {
      field: 'id',
      headerName: 'ใบงาน / วันที่แจ้ง',
      flex: 1.15,
      minWidth: 140,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark, fontSize: 14 }}>
            {row.id}
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
            {row.createdAt}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'issue',
      headerName: 'ปัญหา / ผู้แจ้ง',
      flex: 2,
      minWidth: 210,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0, width: '100%', overflow: 'hidden' }}>
          <Typography
            noWrap
            title={row.issue}
            sx={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.4, width: '100%' }}
          >
            {row.issue}
          </Typography>
          <Typography
            variant="caption"
            title={`${row.reporterName} · ${row.reporterDept}`}
            sx={{
              display: 'block',
              width: '100%',
              color: MC_COLORS.textSecondary,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {row.reporterName} · {row.reporterDept}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'category',
      headerName: 'ประเภทงาน',
      flex: 1.05,
      minWidth: 124,
      renderCell: ({ row }) => (
        <Box
          component="span"
          sx={{
            display: 'inline-block',
            px: 1.25,
            py: 0.3,
            borderRadius: 99,
            bgcolor: MC_COLORS.greenSoft,
            color: MC_COLORS.greenText,
            fontSize: 11.5,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          {row.category}
        </Box>
      ),
    },
    {
      field: 'status',
      headerName: 'สถานะ',
      flex: 0.95,
      minWidth: 120,
      sortable: false,
      renderCell: ({ row }) => {
        const st = TICKET_STATUS_META[row.status];
        return (
          <Box
            component="span"
            sx={{
              display: 'inline-block',
              px: 1.25,
              py: 0.3,
              borderRadius: 99,
              bgcolor: st.bgColor,
              color: st.textColor,
              fontSize: 11.5,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {st.label}
          </Box>
        );
      },
    },
    {
      field: 'total',
      headerName: 'ค่าใช้จ่ายรวม',
      flex: 0.95,
      minWidth: 112,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
          {formatBahtWithSign(row.partsCost + row.vatCost + row.extraCost)}
        </Typography>
      ),
    },
    {
      field: 'actions',
      headerName: '',
      width: 52,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: () => (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: MC_COLORS.greenText }}>
          <Iconify icon="eva:arrow-ios-forward-fill" width={18} />
        </Box>
      ),
    },
  ];

  if (isMobile) {
    const issueMax = Math.max(...frequentIssues.map((item) => item.count), 1);
    const chartMonths = [...monthlyCosts].reverse();
    const monthMax = Math.max(...chartMonths.map((item) => item.total), 1);

    return (
      <McPageShell hideHeader title="ประวัติการซ่อม" subtitle="รายงานและวิเคราะห์">
        <div className={s.root}>
          <MobilePageHead
            title="ประวัติการซ่อม"
            subtitle="ค้นหาใบงานทุกสถานะและสรุปค่าใช้จ่าย"
          />

          <div className={s.row}>
            <div className={s.searchWrap}>
              <Iconify icon="eva:search-fill" width={17} />
              <input
                className={s.input}
                type="search"
                placeholder="ค้นหาเลขใบงาน อาการ ผู้แจ้ง หรือช่าง"
                aria-label="ค้นหาประวัติการซ่อม"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              type="button"
              className={s.searchBtn}
              onClick={handleExportCsv}
              disabled={loading || failed}
              aria-label="ส่งออกประวัติการซ่อมเป็น CSV"
            >
              <Iconify icon="solar:download-bold" width={19} />
            </button>
            <button
              type="button"
              className={s.searchBtn}
              onClick={() => window.print()}
              disabled={loading || failed}
              aria-label="พิมพ์รายงานประวัติการซ่อม"
            >
              <Iconify icon="solar:printer-minimalistic-bold" width={19} />
            </button>
          </div>

          <div className={`${s.chips} ${s.mt10}`} role="group" aria-label="ช่วงเวลาของประวัติ">
            {[
              { key: 'all', label: 'ทั้งหมด' },
              { key: 'day', label: 'รายวัน' },
              { key: 'month', label: 'รายเดือน' },
              { key: 'year', label: 'รายปี' },
            ].map((mode) => (
              <button
                key={mode.key}
                type="button"
                className={`${s.chip} ${mode.key === 'all' ? s.chipAll : ''} ${
                  rangeMode === mode.key ? s.chipActive : ''
                }`}
                style={
                  mode.key === 'all'
                    ? undefined
                    : rangeMode === mode.key
                      ? { background: MC_COLORS.greenSoft, color: MC_COLORS.greenText }
                      : { background: '#fff', color: MC_COLORS.textSecondary }
                }
                aria-pressed={rangeMode === mode.key}
                onClick={() => setRangeMode(mode.key)}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className={`${s.rowBetween} ${s.mb10}`}>
            <select
              className={s.miniSelect}
              aria-label="กรองตามประเภทงาน"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{ flex: 1 }}
            >
              <option value="all">ทุกประเภทงาน</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <span className={`${s.tiny} ${s.muted}`} style={{ whiteSpace: 'nowrap' }}>
              {rangeLabel}
            </span>
          </div>

          <div className={`${s.grid2} ${s.mb10}`}>
            {[
              {
                label: 'ใบงานที่พบ',
                value: String(filtered.length),
                sub: 'ทุกสถานะ',
                small: false,
              },
              {
                label: 'ปิดงานแล้ว',
                value: String(closedCount),
                sub: `${report.closedPercent}% ของทั้งหมด`,
                small: false,
              },
              {
                label: 'อะไหล่ที่เปลี่ยน',
                value: String(replacedPartsQty),
                sub: 'หน่วย',
                small: false,
              },
              {
                label: 'ค่าอะไหล่ก่อน VAT',
                value: formatBahtWithSign(costs.parts),
                sub: `VAT ${formatBahtWithSign(costs.vat)}`,
                small: true,
              },
            ].map((kpi) => (
              <div key={kpi.label} className={s.stat}>
                <span className={s.statLabel}>{kpi.label}</span>
                <b className={`${s.statNum} ${kpi.small ? s.statNumSmall : ''}`}>{kpi.value}</b>
                <span className={s.statSub}>{kpi.sub}</span>
              </div>
            ))}
          </div>

          <div className={`${s.totalCostCard} ${s.mb12}`}>
            <div>
              <span className={s.eyebrow}>TOTAL COST</span>
              <small>ค่าใช้จ่ายรวมทุกใบงาน</small>
            </div>
            <b>{formatBahtWithSign(costs.total)}</b>
            <span>
              อะไหล่รวม VAT {formatBahtWithSign(costs.parts + costs.vat)} + เพิ่มเติม {formatBahtWithSign(costs.extra)}
            </span>
          </div>

          <section className={`${s.card} ${s.cardPad} ${s.mb12}`}>
            <div className={`${s.rowBetween} ${s.mb10}`}>
              <div>
                <h2 className={s.cardTitle}>ปัญหาที่พบบ่อย</h2>
                <p className={s.sectionSub}>จากข้อมูลในฐานข้อมูล</p>
              </div>
              <span className={`${s.pill} ${s.pillNeutral}`}>Top {frequentIssues.length}</span>
            </div>
            {frequentIssues.length === 0 ? (
              <div className={s.emptyBox}>ไม่พบข้อมูลประเภทงานในช่วงนี้</div>
            ) : (
              <div className={s.barList}>
                {frequentIssues.map((issue) => (
                  <div key={issue.rank}>
                    <div className={s.barHead}>
                      <span>
                        <b className={s.issueRank}>{issue.rank}</b>
                        {issue.title}
                      </span>
                      <b className={s.num}>{issue.count} ครั้ง</b>
                    </div>
                    <div className={s.progress}>
                      <span
                        style={{
                          width: `${Math.max(4, (issue.count / issueMax) * 100)}%`,
                          background: issue.rank === 1 ? MC_COLORS.greenPrimary : '#3f8a63',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={`${s.card} ${s.cardPad} ${s.mb12}`}>
            <div className={`${s.rowBetween} ${s.mb12}`}>
              <div>
                <h2 className={s.cardTitle}>สรุปค่าใช้จ่ายตามช่วงเวลา</h2>
                <p className={s.sectionSub}>หน่วยเป็นบาท · รวมค่าอะไหล่และค่าใช้จ่ายเพิ่มเติม</p>
              </div>
              <span className={`${s.pill} ${s.pillNeutral}`}>รายเดือน</span>
            </div>
            {chartMonths.length === 0 ? (
              <div className={s.emptyBox}>ไม่พบข้อมูลค่าใช้จ่าย</div>
            ) : (
              <div className={s.colChart}>
                {chartMonths.map((monthItem) => (
                  <div
                    key={monthItem.month}
                    className={s.colItem}
                    style={{ minWidth: 58 }}
                    title={`${monthItem.month} · ${monthItem.jobs} งาน · ${formatBahtWithSign(monthItem.total)}`}
                  >
                    <span className={s.colVal}>{formatBahtShort(monthItem.total)}</span>
                    <div className={s.colBarWrap}>
                      <div
                        className={s.colBar}
                        style={{
                          height: `${Math.max(8, Math.round((monthItem.total / monthMax) * 100))}%`,
                          background:
                            monthItem.month === chartMonths[chartMonths.length - 1]?.month
                              ? `linear-gradient(180deg, ${MC_COLORS.yellowPrimary}, #dba50a)`
                              : undefined,
                        }}
                      />
                    </div>
                    <span className={s.colLabel} style={{ fontSize: 9.5 }}>
                      {monthItem.month}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {yearlyCosts.map((item) => (
              <div
                key={item.year}
                className={`${s.rowBetween} ${s.mt10}`}
                style={{ paddingTop: 10, borderTop: `1px solid ${MC_COLORS.cardBorder}` }}
              >
                <div>
                  <span className={`${s.tiny} ${s.muted}`}>ปี {item.year}</span>
                  <div className={s.small} style={{ fontWeight: 700 }}>
                    {item.jobs} งาน
                  </div>
                </div>
                <b className={s.num} style={{ color: MC_COLORS.greenDark, fontSize: 15 }}>
                  {formatBahtWithSign(item.total)}
                </b>
              </div>
            ))}
          </section>

          <div className={s.sectionHead}>
            <h2>รายการประวัติใบแจ้งซ่อม</h2>
            <span className={s.hint}>{filtered.length} รายการ</span>
          </div>

          <div className={s.ticketList}>
            {filtered.length === 0 ? (
              <div className={s.emptyBox}>
                <div className={s.emptyIc}>
                  <Iconify icon="eva:search-fill" width={22} />
                </div>
                <b>ไม่พบประวัติการซ่อม</b>
                ลองค้นหาด้วยเลขใบงาน อาการ หรือผู้แจ้ง
              </div>
            ) : (
              filtered.map((ticket) => {
                const group = STATUS_GROUPS.find((g) => inGroup(ticket, g.key)) ?? STATUS_GROUPS[0];
                return (
                  <article
                    key={ticket.id}
                    className={s.historyCard}
                    role="button"
                    tabIndex={0}
                    aria-label={`ดูประวัติ ${ticket.id}`}
                    onClick={() => setDetailTicket(ticket)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setDetailTicket(ticket);
                      }
                    }}
                  >
                    <div className={`${s.rowBetween} ${s.mb8}`}>
                      <span className={s.tcId}>{ticket.id}</span>
                      <MobileStatusPill status={group.key} label={group.label} />
                    </div>
                    <h3 className={s.hcIssue}>{ticket.issue}</h3>
                    <div className={s.tcTags}>
                      <span className={s.tag}>&#123; {ticket.category} &#125;</span>
                      <span className={`${s.tiny} ${s.muted} ${s.truncate}`}>
                        {ticket.reporterName} · {ticket.createdShort}
                      </span>
                    </div>
                    <div className={s.hcFoot}>
                      <div>
                        <small>อะไหล่ {formatBahtWithSign(ticket.partsCost)}</small>
                        <small>เพิ่มเติม {formatBahtWithSign(ticket.extraCost)}</small>
                        <b>{formatBahtWithSign(ticket.partsCost + ticket.vatCost + ticket.extraCost)}</b>
                      </div>
                      <span className={s.hcView}>
                        ดูรายละเอียด
                        <Iconify icon="eva:arrow-ios-forward-fill" width={13} />
                      </span>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>

        <HistoryDetailDialog
          ticket={detailTicket}
          materialRequests={initialMaterialRequests}
          onClose={() => setDetailTicket(null)}
        />
        {printSheet}
      </McPageShell>
    );
  }

  return (
    <McPageShell
      title="ประวัติการซ่อม"
      subtitle="ค้นหาใบงานทุกสถานะและสรุปค่าใช้จ่าย"
    >
      {/* Search & filter card matching 15.png */}
      <Box sx={{ ...mcCardSx, p: 2.5, mb: 2.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1.5 }}>
          ค้นหาและกรองประวัติ
        </Typography>
        <Grid container spacing={2} alignItems="flex-end">
          <Grid size={{ xs: 12, md: 9 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              ค้นหาใบงาน
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="เลขใบงาน อาการ อุปกรณ์ ผู้แจ้ง ช่าง หรือสถานะ"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: MC_COLORS.surfaceSoft } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              ประเภทงาน
            </Typography>
            <Select
              fullWidth
              size="small"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              sx={{ borderRadius: '10px' }}
            >
              <MenuItem value="all">ทั้งหมด</MenuItem>
              {categories.map((c) => (
                <MenuItem key={c} value={c}>{c}</MenuItem>
              ))}
            </Select>
          </Grid>
        </Grid>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1.5}
          sx={{ mt: 2 }}
        >
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            {[
              { key: 'all', label: 'ทั้งหมด' },
              { key: 'day', label: 'รายวัน' },
              { key: 'month', label: 'รายเดือน' },
              { key: 'year', label: 'รายปี' },
            ].map((m) => (
              <Button
                key={m.key}
                size="small"
                onClick={() => setRangeMode(m.key)}
                sx={rangeMode === m.key ? mcDarkBtnSx : mcOutlinedBtnSx}
              >
                {m.label}
              </Button>
            ))}
            <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, fontWeight: 600, ml: { sm: 0.5 } }}>
              ช่วงข้อมูล: {rangeLabel}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="outlined"
              disabled={loading || failed}
              onClick={handleExportCsv}
              sx={mcOutlinedBtnSx}
            >
              ส่งออก CSV
            </Button>
            <Button
              size="small"
              variant="outlined"
              disabled={loading || failed}
              onClick={() => window.print()}
              sx={mcOutlinedBtnSx}
            >
              พิมพ์รายงาน
            </Button>
          </Stack>
        </Stack>
      </Box>

      {/* 5 KPI cards matching 15.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { label: 'ใบงานที่พบ', value: String(filtered.length), sub: 'ทุกสถานะ', highlight: false },
          { label: 'ปิดงานแล้ว', value: String(closedCount), sub: `${report.closedPercent}% ของทั้งหมด`, highlight: false },
          { label: 'อะไหล่ที่เปลี่ยน', value: String(replacedPartsQty), sub: 'หน่วย', highlight: false },
          { label: 'ค่าอะไหล่ก่อน VAT', value: formatBahtWithSign(costs.parts), sub: `VAT ${formatBahtWithSign(costs.vat)}`, highlight: false },
          { label: 'ค่าใช้จ่ายรวมทุกใบงาน', value: formatBahtWithSign(costs.total), sub: `อะไหล่รวม VAT ${formatBahtWithSign(costs.parts + costs.vat)} + เพิ่มเติม ${formatBahtWithSign(costs.extra)}`, highlight: true },
        ].map((k) => (
          <Grid key={k.label} size={{ xs: 6, md: 2.4 }}>
            <Box
              sx={{
                ...mcCardSx,
                p: 2.25,
                height: '100%',
                ...(k.highlight && {
                  bgcolor: MC_COLORS.yellowSoft,
                  borderColor: MC_COLORS.yellowBorder,
                }),
              }}
            >
              <Typography variant="caption" sx={{ color: k.highlight ? MC_COLORS.yellowText : MC_COLORS.textSecondary, fontWeight: 700 }}>
                {k.label}
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 800, color: MC_COLORS.greenDark, my: 0.5 }}>
                {k.value}
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                {k.sub}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* Frequent Issues & Cost Summary matching 16.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>ปัญหาที่พบบ่อย</Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>จากข้อมูลในฐานข้อมูล</Typography>
              </Box>
              <Box sx={{ px: 1.5, py: 0.4, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 12, fontWeight: 700 }}>
                {filtered.length} ใบงาน
              </Box>
            </Stack>

            <Stack spacing={1.25}>
              {frequentIssues.map((item) => (
                <Stack
                  key={item.rank}
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    border: `1px solid ${MC_COLORS.cardBorder}`,
                    bgcolor: item.rank === 1 ? MC_COLORS.surfaceTint : '#ffffff',
                  }}
                >
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Box
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        bgcolor: MC_COLORS.greenSoft,
                        color: MC_COLORS.greenText,
                        fontWeight: 800,
                        fontSize: 12.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {item.rank}
                    </Box>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.title}</Typography>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{item.category}</Typography>
                    </Box>
                  </Stack>
                  <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                    {item.count} ครั้ง
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>สรุปค่าใช้จ่ายตามช่วงเวลา</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค่าอะไหล่รวม VAT และค่าใช้จ่ายเพิ่มเติม
            </Typography>

            <Grid container spacing={1.5} sx={{ mt: 1.5 }}>
              <Grid size={{ xs: 7 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', bgcolor: MC_COLORS.surfaceSoft, border: `1px solid ${MC_COLORS.cardBorder}` }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                    12 เดือนล่าสุด
                  </Typography>
                  <Stack spacing={1.5} sx={{ mt: 1.25 }}>
                    {monthlyCosts.map((m) => (
                      <Stack key={m.month} direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{m.month}</Typography>
                          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{m.jobs} งาน</Typography>
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                          {formatBahtWithSign(m.total)}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
              </Grid>
              <Grid size={{ xs: 5 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', bgcolor: MC_COLORS.surfaceSoft, border: `1px solid ${MC_COLORS.cardBorder}` }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                    รายปี
                  </Typography>
                  <Stack spacing={1.5} sx={{ mt: 1.25 }}>
                    {yearlyCosts.map((item) => (
                      <Box key={item.year}>
                        <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.year}</Typography>
                          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{item.jobs} งาน</Typography>
                        </Stack>
                        <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                          {formatBahtWithSign(item.total)}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Grid>
      </Grid>

      {/* Expandable History Table matching 17.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2.5 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>รายการประวัติใบแจ้งซ่อม</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค่าอะไหล่และค่าใช้จ่ายเพิ่มเติมแยกตามเลขใบงาน คลิกเพื่อดูรายละเอียด
            </Typography>
          </Box>
          <Box sx={{ px: 1.5, py: 0.4, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 12, fontWeight: 700 }}>
            พบ {filtered.length} รายการ
          </Box>
        </Stack>

        <DataGrid
          rows={filtered}
          columns={columns}
          getRowId={(row) => row.id}
          autoHeight
          disableRowSelectionOnClick
          showToolbar={false}
          rowHeight={74}
          columnHeaderHeight={44}
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
          getRowClassName={() => 'mc-row-interactive'}
          onRowClick={(params) => setDetailTicket(params.row)}
          sx={mcDataGridSx}
          localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ไม่พบประวัติใบแจ้งซ่อมตามเงื่อนไข' }}
        />
      </Box>

      <HistoryDetailDialog
        ticket={detailTicket}
        materialRequests={initialMaterialRequests}
        onClose={() => setDetailTicket(null)}
      />
      {printSheet}
    </McPageShell>
  );
}
