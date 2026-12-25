'use client';

import type { IconifyProps } from 'src/components/iconify';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';

import { Iconify } from 'src/components/iconify';

import { type RepairTicket } from './mock-data';
import { saveManpowerSettings } from './api-client';
import { McPageShell } from './components/mc-shell';
import { useIsMobile } from './mobile/use-is-mobile';
import { McDonutChart } from './components/mc-charts';
import { s, MobileFlag, MobilePageHead } from './mobile/mobile-ui';
import { ImagePreviewDialog, type ImagePreviewTarget } from './components/image-preview';
import { MonthlySummaryDocument } from './report-export/templates/monthly-summary-document';
import { PdfReportDocument, ReportPngDocument } from './report-export/templates/report-document';
import { ExecutiveDashboardDocument } from './report-export/templates/executive-dashboard-document';
import {
  mountHidden,
  downloadXlsx,
  downloadTextFile,
  downloadNodeAsPng,
  downloadPdfFromRoot,
} from './report-export/render';
import {
  mcCardSx,
  MC_COLORS,
  mcDarkBtnSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  type TicketStatus,
  TICKET_STATUS_META,
} from './theme';
import {
  buildExcelRows,
  CATEGORY_COLORS,
  formatThaiMonth,
  type SectionKey,
  buildLineSummary,
  filterReportTickets,
  formatFileTimestamp,
  computeDashboardData,
  REPORT_SECTION_OPTIONS,
  computeMonthlySummaryData,
} from './report-export/report-metrics';

// ----------------------------------------------------------------------

const REPORT_STATUS_OPTIONS: { value: 'all' | TicketStatus; label: string }[] = [
  { value: 'all', label: 'ทั้งหมด' },
  ...(Object.entries(TICKET_STATUS_META) as [
    TicketStatus,
    (typeof TICKET_STATUS_META)[TicketStatus],
  ][]).map(([value, meta]) => ({ value, label: meta.label })),
];

export function RealtimeReportView({
  initialTickets,
  initialManpower,
}: {
  initialTickets: RepairTicket[];
  initialManpower?: { techCount: number; asrsCount: number };
}) {
  const router = useRouter();
  const isMobile = useIsMobile();
  const [tickets, setTickets] = useState<RepairTicket[]>(initialTickets);
  const [periodType, setPeriodType] = useState('monthly');
  const [month, setMonth] = useState('2026-12');
  const [section, setSection] = useState('all');
  const [techCount, setTechCount] = useState(initialManpower?.techCount ?? 2);
  const [asrsCount, setAsrsCount] = useState(initialManpower?.asrsCount ?? 2);
  const [lineText, setLineText] = useState(() =>
    buildLineSummary({
      tickets: initialTickets,
      month: '2026-12',
      section: 'all',
      manpower: {
        techCount: initialManpower?.techCount ?? 2,
        asrsCount: initialManpower?.asrsCount ?? 2,
      },
    })
  );
  const [toast, setToast] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [reportPeriod, setReportPeriod] = useState<'all' | 'monthly' | 'range'>('all');
  const [reportMonth, setReportMonth] = useState('2026-12');
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');
  const [reportSection, setReportSection] = useState<string>('all');
  const [reportStatus, setReportStatus] = useState<'all' | TicketStatus>('all');
  const [reportCategory, setReportCategory] = useState<string>('all');
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(null);
  const [previewSearch, setPreviewSearch] = useState('');
  const [showAllPreview, setShowAllPreview] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<{
    items: ImagePreviewTarget[];
    index: number;
  } | null>(null);

  const CATEGORY_SUMMARY = useMemo(() => {
    const counts = new Map<string, number>();
    tickets.forEach((t) => counts.set(t.category, (counts.get(t.category) ?? 0) + 1));
    const total = tickets.length || 1;
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count], idx) => ({
        name,
        count,
        percent: Math.round((count / total) * 100),
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }));
  }, [tickets]);
  const totalCategoryCount = CATEGORY_SUMMARY.reduce((acc, c) => acc + c.count, 0);

  const reportCategoryOptions = useMemo(
    () => Array.from(new Set(tickets.map((t) => t.category))).sort(),
    [tickets]
  );

  const reportTickets = useMemo(
    () =>
      filterReportTickets(tickets, {
        period: reportPeriod,
        month: reportMonth,
        from: reportFrom,
        to: reportTo,
        section: reportSection as SectionKey,
        status: reportStatus,
        category: reportCategory,
      }),
    [
      tickets,
      reportPeriod,
      reportMonth,
      reportFrom,
      reportTo,
      reportSection,
      reportStatus,
      reportCategory,
    ]
  );

  const previewTickets = useMemo(() => {
    const q = previewSearch.trim().toLowerCase();
    if (!q) return reportTickets;
    return reportTickets.filter((t) =>
      [
        t.id,
        t.issue,
        t.reporterName,
        t.reporterDept,
        t.category,
        TICKET_STATUS_META[t.status].label,
        t.technicianName,
        t.location ?? '',
        t.zone ?? '',
        t.reporterPhone ?? '',
      ].some((value) => value.toLowerCase().includes(q))
    );
  }, [reportTickets, previewSearch]);

  const visiblePreviewTickets = showAllPreview ? previewTickets : previewTickets.slice(0, 10);

  useEffect(() => {
    setShowAllPreview(false);
  }, [
    previewSearch,
    reportPeriod,
    reportMonth,
    reportFrom,
    reportTo,
    reportSection,
    reportStatus,
    reportCategory,
  ]);

  const generatedLineText = useMemo(
    () =>
      buildLineSummary({
        tickets,
        month,
        section: section as SectionKey,
        manpower: { techCount, asrsCount },
      }),
    [tickets, month, section, techCount, asrsCount]
  );

  useEffect(() => {
    setLineText(generatedLineText);
  }, [generatedLineText]);

  const reportPeriodLabel =
    reportPeriod === 'monthly'
      ? formatThaiMonth(reportMonth)
      : reportPeriod === 'range'
        ? reportFrom || reportTo
          ? `${reportFrom || '...'} – ${reportTo || '...'}`
          : 'ทุกช่วงวันที่'
        : 'ทุกช่วงเวลา';
  const reportSectionLabel =
    REPORT_SECTION_OPTIONS.find((opt) => opt.value === reportSection)?.label ??
    'รวมทั้งแผนกเทคนิค';
  const reportStatusLabel =
    reportStatus === 'all' ? 'ทั้งหมด' : TICKET_STATUS_META[reportStatus].label;

  const closedJobsCount = tickets.filter((t) => t.status === 'closed').length;
  const inProgressCount = tickets.filter((t) => t.status !== 'closed' && t.status !== 'cancelled').length;
  const closedPercent = tickets.length ? Math.round((closedJobsCount / tickets.length) * 100) : 0;
  const overallOpen = tickets.length - closedJobsCount;

  const sectionCards = useMemo(() => {
    const map = new Map<string, { total: number; closed: number }>();
    tickets.forEach((t) => {
      const cur = map.get(t.section) ?? { total: 0, closed: 0 };
      cur.total += 1;
      if (t.status === 'closed') cur.closed += 1;
      map.set(t.section, cur);
    });
    const cards: {
      title: string;
      pct: string;
      meta: string;
      bg: string;
      border: string;
      color: string;
    }[] = Array.from(map.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 2)
      .map(([name, stat], idx) => ({
        title: name === '-' ? 'ไม่ระบุส่วนงาน' : name,
        pct: stat.total ? `${Math.round((stat.closed / stat.total) * 100)}%` : '0%',
        meta: `ทั้งหมด ${stat.total} งาน · ปิดแล้ว ${stat.closed} · คงค้าง ${stat.total - stat.closed}`,
        bg: idx === 0 ? '#f1faf4' : MC_COLORS.purpleSoft,
        border: idx === 0 ? '#c6e6d3' : MC_COLORS.purpleBorder,
        color: idx === 0 ? MC_COLORS.greenPrimary : MC_COLORS.purpleText,
      }));
    cards.push({
      title: 'รวมทั้งแผนกเทคนิค',
      pct: `${closedPercent}%`,
      meta: `ทั้งหมด ${tickets.length} งาน · ปิดแล้ว ${closedJobsCount} · กำลังพล ${techCount + asrsCount} คน · คงค้าง ${overallOpen}`,
      bg: '#fff9e6',
      border: MC_COLORS.yellowBorder,
      color: '#9c6e00',
    });
    return cards;
  }, [tickets, closedPercent, closedJobsCount, overallOpen, techCount, asrsCount]);

  const handleSaveManpower = async () => {
    const res = await saveManpowerSettings({ techCount, asrsCount });
    if (!res.ok) {
      setToast(res.error);
    } else {
      router.refresh();
    }
  };

  const runExport = async (key: string, successMessage: string, task: () => Promise<void>) => {
    if (exporting) return;
    setExporting(key);
    try {
      await task();
      setToast(successMessage);
    } catch (error) {
      setToast(`ส่งออกไม่สำเร็จ: ${error instanceof Error ? error.message : 'เกิดข้อผิดพลาด'}`);
    } finally {
      setExporting(null);
    }
  };

  const getReportDocProps = (generatedAt: Date) => ({
    tickets: reportTickets,
    generatedAt,
    periodLabel: reportPeriodLabel,
    sectionKey: reportSection as SectionKey,
    manpower: { techCount, asrsCount },
  });

  const handleTopAction = async (key: string, label: string) => {
    if (key === 'line') {
      await handleCopyLine();
      return;
    }

    if (key === 'excel') {
      await runExport('excel', 'ส่งออก Excel แล้ว', async () => {
        await downloadXlsx(
          buildExcelRows(reportTickets),
          `maintenance-jobs_${formatFileTimestamp(new Date())}.xlsx`
        );
      });
      return;
    }

    if (key === 'report-png') {
      await runExport('report-png', 'ดาวน์โหลดรูป PNG แล้ว', async () => {
        const generatedAt = new Date();
        const { root, cleanup } = await mountHidden(
          <ReportPngDocument {...getReportDocProps(generatedAt)} />,
          1600
        );
        try {
          await downloadNodeAsPng(root, {
            width: 1600,
            height: root.scrollHeight,
            fileName: `realtime-report_${formatFileTimestamp(generatedAt)}.png`,
          });
        } finally {
          cleanup();
        }
      });
      return;
    }

    if (key === 'report-pdf') {
      await runExport('report-pdf', 'ส่งออก PDF แล้ว', async () => {
        const generatedAt = new Date();
        const { root, cleanup } = await mountHidden(
          <PdfReportDocument {...getReportDocProps(generatedAt)} />,
          1275
        );
        try {
          await downloadPdfFromRoot(root, `realtime-report_${formatFileTimestamp(generatedAt)}.pdf`);
        } finally {
          cleanup();
        }
      });
      return;
    }

    if (key === 'monthly-png') {
      await runExport('monthly-png', 'ดาวน์โหลดสรุปเดือน PNG แล้ว', async () => {
        const data = computeMonthlySummaryData({
          tickets,
          month,
          section: section as SectionKey,
        });
        const { root, cleanup } = await mountHidden(<MonthlySummaryDocument data={data} />, 1920);
        try {
          await downloadNodeAsPng(root, {
            width: 1920,
            height: 1080,
            fileName: `monthly-summary_${month}.png`,
          });
        } finally {
          cleanup();
        }
      });
      return;
    }

    if (key === 'dashboard') {
      await runExport('dashboard', 'ดาวน์โหลด Dashboard ผู้บริหาร แล้ว', async () => {
        const data = computeDashboardData({
          tickets,
          month,
          section: section as SectionKey,
          manpower: { techCount, asrsCount },
        });
        const { root, cleanup } = await mountHidden(<ExecutiveDashboardDocument data={data} />, 1920);
        try {
          await downloadNodeAsPng(root, {
            width: 1920,
            height: 1080,
            fileName: `executive-dashboard_${month}.png`,
          });
        } finally {
          cleanup();
        }
      });
      return;
    }

    setToast(`โหมด Mockup: ${label}`);
  };

  const handleDownloadLineText = () => {
    downloadTextFile(
      lineText,
      `line-kpi-summary_${month || formatFileTimestamp(new Date())}.txt`
    );
    setToast('ดาวน์โหลดเอกสาร .txt แล้ว');
  };

  const handleCopyTicketId = async (id: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(id).catch(() => {});
    }
    setToast(`คัดลอกเลขใบงาน ${id} แล้ว`);
  };

  const handleCopyLine = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(lineText).catch(() => {});
    }
    setToast('คัดลอกข้อความสรุป KPI สำหรับส่ง LINE แล้ว');
  };

  const openTicketPhoto = (ticket: RepairTicket, photoId: string) => {
    const photos = ticket.photos ?? [];
    const items: ImagePreviewTarget[] = photos.map((photo) => ({
      kind: 'url',
      url: photo.url,
      title:
        photo.fileName ||
        (photo.type === 'closing_photo' ? 'รูปหลังซ่อม / ปิดงาน' : 'รูปแจ้งซ่อม'),
    }));
    if (items.length === 0) return;
    setPhotoPreview({
      items,
      index: Math.max(
        0,
        photos.findIndex((photo) => photo.id === photoId)
      ),
    });
  };

  const movePhotoPreview = (delta: number) => {
    setPhotoPreview((current) => {
      if (!current || current.items.length < 2) return current;
      return {
        ...current,
        index: (current.index + delta + current.items.length) % current.items.length,
      };
    });
  };

  const photoPreviewTarget = photoPreview?.items[photoPreview.index] ?? null;
  const hasMultiplePreviewPhotos = (photoPreview?.items.length ?? 0) > 1;
  const photoPreviewDialog = (
    <ImagePreviewDialog
      target={photoPreviewTarget}
      onClose={() => setPhotoPreview(null)}
      onPrev={hasMultiplePreviewPhotos ? () => movePhotoPreview(-1) : undefined}
      onNext={hasMultiplePreviewPhotos ? () => movePhotoPreview(1) : undefined}
      positionLabel={
        hasMultiplePreviewPhotos && photoPreview
          ? `${photoPreview.index + 1} / ${photoPreview.items.length}`
          : undefined
      }
    />
  );

  if (isMobile) {
    const topCategory = CATEGORY_SUMMARY[0];
    const topPct =
      topCategory && totalCategoryCount
        ? `${Math.round((topCategory.count / totalCategoryCount) * 100)}%`
        : '0%';
    const exportTiles: {
      key: string;
      label: string;
      icon: IconifyProps['icon'];
      dark?: boolean;
    }[] = [
      { key: 'line', label: 'สรุป KPI ส่ง LINE', icon: 'solar:file-text-bold' },
      { key: 'report-pdf', label: 'ส่งออก PDF', icon: 'eva:cloud-download-fill' },
      { key: 'monthly-png', label: 'สรุปเดือน PNG', icon: 'solar:calendar-date-bold' },
      { key: 'excel', label: 'ส่งออก Excel', icon: 'solar:chart-square-outline' },
      { key: 'dashboard', label: 'Dashboard ผู้บริหาร', icon: 'solar:monitor-bold', dark: true },
    ];

    return (
      <McPageShell hideHeader title="รายงาน Real-time" subtitle="รายงานและวิเคราะห์">
        <div className={s.root}>
          <MobilePageHead
            title="รายงาน Real-time"
            subtitle="แยกประเภทงานตามช่วงเวลาและส่วนงาน พร้อมส่งออกได้ทันที"
            flags={
              <MobileFlag tone="green">
                <span className={s.liveDot} />
                อัปเดตอัตโนมัติทุก 30 วินาที
              </MobileFlag>
            }
          />

          <div className={`${s.card} ${s.cardPad} ${s.rtFilter}`}>
            <div className={`${s.seg} ${s.mb10}`} role="group" aria-label="ช่วงเวลารายงาน">
              {[
                { key: 'monthly', label: 'รายเดือน' },
                { key: 'daily', label: 'รายวัน' },
                { key: 'yearly', label: 'รายปี' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`${s.segBtn} ${periodType === item.key ? s.segActive : ''}`}
                  aria-pressed={periodType === item.key}
                  onClick={() => setPeriodType(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className={s.grid2}>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="mc-rt-month">
                  เดือน
                </label>
                <input
                  id="mc-rt-month"
                  className={s.input}
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
              </div>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="mc-rt-section">
                  ส่วนงาน
                </label>
                <select
                  id="mc-rt-section"
                  className={s.select}
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                >
                  <option value="all">รวมทั้งแผนกเทคนิค</option>
                  <option value="maint">ส่วนงานซ่อมบำรุงเทคนิค</option>
                  <option value="asrs">ส่วนงาน Support ASRS</option>
                </select>
              </div>
            </div>

            <div className={s.manpowerRow}>
              <div
                className={s.manpowerBox}
                style={{ background: '#eef9f2', border: '1px solid #bce2cb', color: MC_COLORS.greenText }}
              >
                <span style={{ flex: 1 }}>กำลังพลซ่อมบำรุง</span>
                <input
                  type="number"
                  aria-label="กำลังพลเทคนิคซ่อมบำรุง"
                  value={techCount}
                  onChange={(e) => setTechCount(Number(e.target.value) || 1)}
                  onBlur={handleSaveManpower}
                />
                <span>คน</span>
              </div>
              <div
                className={s.manpowerBox}
                style={{
                  background: MC_COLORS.purpleSoft,
                  border: `1px solid ${MC_COLORS.purpleBorder}`,
                  color: MC_COLORS.purpleText,
                }}
              >
                <span style={{ flex: 1 }}>กำลังพล ASRS</span>
                <input
                  type="number"
                  aria-label="กำลังพลเทคนิค Support ASRS"
                  value={asrsCount}
                  onChange={(e) => setAsrsCount(Number(e.target.value) || 1)}
                  onBlur={handleSaveManpower}
                />
                <span>คน</span>
              </div>
            </div>

            <p className={`${s.tiny} ${s.muted} ${s.mt10}`}>
              {formatThaiMonth(month)} · ข้อมูลจากฐานข้อมูลล่าสุด
            </p>
          </div>

          <div className={s.rtKpis}>
            {([
              {
                label: 'งานทั้งหมด',
                value: tickets.length,
                sub: 'รายการ',
                icon: 'solar:file-text-bold',
              },
              {
                label: 'กำลังดำเนินการ',
                value: inProgressCount,
                sub: `${tickets.length ? Math.round((inProgressCount / tickets.length) * 100) : 0}% ของทั้งหมด`,
                icon: 'solar:clock-circle-bold',
              },
              {
                label: 'ปิดงานสำเร็จ',
                value: closedJobsCount,
                sub: `ประสิทธิภาพ ${closedPercent}%`,
                icon: 'solar:check-circle-bold',
              },
            ] as const).map((kpi) => (
              <div key={kpi.label} className={s.rtKpi}>
                <div className={s.rtKpiHead}>
                  <span className={s.rtKpiIc}>
                    <Iconify icon={kpi.icon} width={13} />
                  </span>
                  <span className={s.rtKpiLabel}>{kpi.label}</span>
                </div>
                <b>{kpi.value}</b>
                <small>{kpi.sub}</small>
              </div>
            ))}
          </div>

          <div className={s.sectionPctRow}>
            {sectionCards.map((cardItem) => (
              <div
                key={cardItem.title}
                className={s.sectionPctCard}
                style={{ background: cardItem.bg, border: `1.5px solid ${cardItem.border}` }}
              >
                <p style={{ color: cardItem.color }}>{cardItem.title}</p>
                <strong style={{ color: cardItem.color }}>{cardItem.pct}</strong>
                <small>{cardItem.meta}</small>
              </div>
            ))}
          </div>

          <section className={`${s.card} ${s.cardPad} ${s.mb12}`}>
            <div className={`${s.rowBetween} ${s.rowTop} ${s.mb12}`}>
              <div>
                <h2 className={s.cardTitle}>ปริมาณงานแยกตามประเภท</h2>
                <p className={s.sectionSub}>จำนวนใบงานทั้งหมดในช่วงเวลาที่เลือก</p>
              </div>
              <span className={`${s.pill} ${s.pillNeutral}`}>{formatThaiMonth(month)}</span>
            </div>
            {CATEGORY_SUMMARY.length === 0 ? (
              <div className={s.emptyBox}>ยังไม่มีข้อมูลงานแยกตามประเภท</div>
            ) : (
              <div className={s.barList}>
                {CATEGORY_SUMMARY.map((cat) => (
                  <div key={cat.name}>
                    <div className={s.barHead}>
                      <span>{cat.name}</span>
                      <b className={s.num}>{cat.count}</b>
                    </div>
                    <div className={s.progress}>
                      <span style={{ width: `${cat.percent}%`, background: cat.color }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={`${s.card} ${s.cardPad} ${s.mb12}`}>
            <h2 className={`${s.cardTitle} ${s.mb12}`}>สัดส่วนตามประเภทงาน</h2>
            <div className={s.shareBody}>
              <McDonutChart
                size={116}
                thickness={15}
                trackColor="#edf1ee"
                textColor={MC_COLORS.textPrimary}
                subTextColor={MC_COLORS.textSecondary}
                centerLabel={topPct}
                centerSublabel={topCategory?.name ?? 'งานทั้งหมด'}
                segments={CATEGORY_SUMMARY.map((c) => ({
                  value: c.count,
                  color: c.color,
                  label: c.name,
                }))}
              />
              <div className={s.shareLegend}>
                {CATEGORY_SUMMARY.map((c) => (
                  <div key={c.name}>
                    <i style={{ background: c.color }} />
                    <span>{c.name}</span>
                    <b className={s.num}>{c.count}</b>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className={s.lineCard}>
            <div className={`${s.row} ${s.rowTop} ${s.mb10}`}>
              <span className={s.actionIc}>
                <Iconify icon="solar:file-text-bold" width={19} />
              </span>
              <div>
                <p className={s.eyebrow}>MONTHLY KPI · LINE EXECUTIVE REPORT</p>
                <h2 className={s.cardTitle}>สรุป KPI ประจำเดือน สำหรับส่ง LINE</h2>
                <p className={s.sectionSub}>
                  ระบบเรียบเรียงจากข้อมูลงานจริง แก้ไขข้อความก่อนคัดลอกได้
                </p>
              </div>
            </div>
            <textarea
              className={s.linePreview}
              rows={9}
              value={lineText}
              onChange={(e) => setLineText(e.target.value)}
              aria-label="ข้อความสรุป KPI สำหรับส่ง LINE"
            />
            <div className={`${s.row} ${s.mt10}`}>
              <button
                type="button"
                className={`${s.btn} ${s.btnPrimary} ${s.grow}`}
                onClick={() => void handleCopyLine()}
              >
                <Iconify icon="solar:copy-bold" width={17} />
                คัดลอกสำหรับ LINE
              </button>
              <button
                type="button"
                className={`${s.btn} ${s.btnOutline}`}
                style={{ width: 44, padding: 0 }}
                onClick={() => {
                  setLineText(generatedLineText);
                  setToast('สร้างข้อความสรุปใหม่แล้ว');
                }}
                aria-label="สร้างข้อความสรุปใหม่"
              >
                <Iconify icon="solar:restart-bold" width={18} />
              </button>
              <button
                type="button"
                className={`${s.btn} ${s.btnOutline}`}
                style={{ width: 44, padding: 0 }}
                onClick={handleDownloadLineText}
                aria-label="ดาวน์โหลดเอกสารสรุป KPI"
              >
                <Iconify icon="solar:download-bold" width={18} />
              </button>
            </div>
          </section>

          <section className={`${s.card} ${s.cardPad} ${s.mb12}`}>
            <h2 className={s.cardTitle}>ส่งออกรายงาน</h2>
            <p className={`${s.sectionSub} ${s.mb10}`}>
              เลือกไฟล์ที่ต้องการ ระบบจะสร้างจากข้อมูลชุดเดียวกับรายงานด้านบน
            </p>
            <div className={s.exportGrid}>
              {exportTiles.map((tile) => (
                <button
                  key={tile.key}
                  type="button"
                  className={`${s.exportTile} ${tile.dark ? s.exportTileDark : ''}`}
                  disabled={exporting !== null}
                  onClick={() => void handleTopAction(tile.key, tile.label)}
                >
                  <span className={s.exportIc}>
                    <Iconify icon={tile.icon} width={16} />
                  </span>
                  <span>{tile.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={`${s.card} ${s.cardPad} ${s.mb12}`}>
            <div className={`${s.rowBetween} ${s.rowTop} ${s.mb10}`}>
              <div>
                <h2 className={s.cardTitle}>เอกสารรายงานใบแจ้งซ่อม</h2>
                <p className={s.sectionSub}>รายงานพร้อมรูปภาพ แยกตามช่วงเวลาและสถานะ</p>
              </div>
              <span className={`${s.pill} ${s.pillGreen}`}>
                <Iconify icon="solar:file-text-bold" width={13} />
                PDF / รูปภาพ
              </span>
            </div>

            <div className={s.grid2}>
              <select
                className={s.miniSelect}
                aria-label="ช่วงเวลาของเอกสารรายงาน"
                value={reportPeriod}
                onChange={(e) =>
                  setReportPeriod(e.target.value as 'all' | 'monthly' | 'range')
                }
              >
                <option value="all">ทั้งหมด</option>
                <option value="monthly">รายเดือน</option>
                <option value="range">ช่วงวันที่</option>
              </select>
              <select
                className={s.miniSelect}
                aria-label="ส่วนงานของเอกสารรายงาน"
                value={reportSection}
                onChange={(e) => setReportSection(e.target.value)}
              >
                {REPORT_SECTION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {reportPeriod === 'monthly' && (
                <input
                  className={s.miniInput}
                  type="month"
                  aria-label="เดือนของเอกสารรายงาน"
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                />
              )}
              {reportPeriod === 'range' && (
                <>
                  <input
                    className={s.miniInput}
                    type="date"
                    aria-label="จากวันที่"
                    value={reportFrom}
                    onChange={(e) => setReportFrom(e.target.value)}
                  />
                  <input
                    className={s.miniInput}
                    type="date"
                    aria-label="ถึงวันที่"
                    value={reportTo}
                    onChange={(e) => setReportTo(e.target.value)}
                  />
                </>
              )}
              <select
                className={s.miniSelect}
                aria-label="สถานะงานของเอกสารรายงาน"
                value={reportStatus}
                onChange={(e) => setReportStatus(e.target.value as 'all' | TicketStatus)}
              >
                {REPORT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                className={s.miniSelect}
                aria-label="ประเภทงานของเอกสารรายงาน"
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value)}
              >
                <option value="all">ทุกประเภทงาน</option>
                {reportCategoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <p className={`${s.small} ${s.mt10} ${s.mb10}`} style={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
              พบ {reportTickets.length} Job · {reportPeriodLabel} · {reportSectionLabel} ·{' '}
              {reportStatusLabel}
            </p>

            <div className={s.grid2}>
              <button
                type="button"
                className={`${s.btn} ${s.btnSm} ${s.btnDark}`}
                disabled={exporting !== null}
                onClick={() => void handleTopAction('report-pdf', 'ส่งออก PDF')}
              >
                <Iconify icon="eva:cloud-download-fill" width={16} />
                Export PDF
              </button>
              <button
                type="button"
                className={`${s.btn} ${s.btnSm} ${s.btnSoft}`}
                disabled={exporting !== null}
                onClick={() => void handleTopAction('report-png', 'ดาวน์โหลดรูป PNG')}
              >
                <Iconify icon="solar:download-bold" width={16} />
                Export รูปภาพ
              </button>
            </div>

            <input
              className={`${s.miniInput} ${s.mt10}`}
              type="search"
              placeholder="ค้นหาเลขใบงาน อาการ ผู้แจ้ง ประเภทงาน สถานะ"
              aria-label="ค้นหาเอกสารรายงานใบแจ้งซ่อม"
              value={previewSearch}
              onChange={(e) => setPreviewSearch(e.target.value)}
            />
            <p className={`${s.tiny} ${s.muted} ${s.mt10}`}>
              แสดง {visiblePreviewTickets.length} จาก {previewTickets.length} รายการ
            </p>

            <div className={`${s.docPreview} ${s.mt12}`}>
              {previewTickets.length === 0 ? (
                <div className={s.emptyBox}>
                  {reportTickets.length === 0
                    ? 'ไม่พบงานตามเงื่อนไขที่เลือก'
                    : 'ไม่พบงานที่ตรงกับคำค้นหา'}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {visiblePreviewTickets.map((ticket) => {
                    const reporterPhoto = (ticket.photos ?? []).find(
                      (photo) => photo.type === 'reporter_photo'
                    );
                    const closingPhoto = (ticket.photos ?? []).find(
                      (photo) => photo.type === 'closing_photo'
                    );
                    return (
                      <article
                        key={ticket.id}
                        className={s.card}
                        style={{ padding: 11, borderRadius: 14 }}
                      >
                        <div className={s.docHead}>
                          <div>
                            <button
                              type="button"
                              onClick={() => void handleCopyTicketId(ticket.id)}
                              aria-label={`คัดลอกเลขใบงาน ${ticket.id}`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: 0,
                                border: 0,
                                background: 'none',
                                cursor: 'pointer',
                                color: 'inherit',
                                font: 'inherit',
                              }}
                            >
                              <b>{ticket.id}</b>
                              <Iconify icon="solar:copy-bold" width={13} />
                            </button>
                            <small>
                              {ticket.createdAt} · {ticket.category}
                            </small>
                          </div>
                          <span
                            className={s.pill}
                            style={{
                              background: TICKET_STATUS_META[ticket.status].bgColor,
                              borderColor: TICKET_STATUS_META[ticket.status].borderColor,
                              color: TICKET_STATUS_META[ticket.status].textColor,
                            }}
                          >
                            {TICKET_STATUS_META[ticket.status].label}
                          </span>
                        </div>
                        <p className={s.docIssue}>{ticket.issue}</p>
                        <div className={s.docMeta}>
                          <div>
                            <span>ผู้แจ้ง / แผนก</span>
                            <b>
                              {ticket.reporterName} · {ticket.reporterDept}
                            </b>
                          </div>
                          <div>
                            <span>สถานที่ / โซน</span>
                            <b>
                              {ticket.location || '-'}
                              {ticket.zone ? ` · ${ticket.zone}` : ''}
                            </b>
                          </div>
                          <div>
                            <span>ช่างผู้รับงาน</span>
                            <b>{ticket.technicianName}</b>
                          </div>
                          <div>
                            <span>ระยะเวลา</span>
                            <b>{ticket.durationText}</b>
                          </div>
                        </div>
                        <div className={`${s.grid2} ${s.mt10}`}>
                          {[
                            { photo: reporterPhoto, label: 'รูปแจ้งซ่อม' },
                            { photo: closingPhoto, label: 'รูปหลังซ่อม' },
                          ].map((slot) => {
                            const photo = slot.photo;
                            return (
                              <div key={slot.label}>
                                <div className={s.docPhoto}>
                                  {photo ? (
                                    <button
                                      type="button"
                                      className={s.docPhotoOpen}
                                      aria-label={`ดูตัวอย่าง${photo.fileName || slot.label}`}
                                      onClick={() => openTicketPhoto(ticket, photo.id)}
                                    >
                                      <img
                                        className={s.docPhotoImg}
                                        src={photo.url}
                                        alt={photo.fileName || slot.label}
                                      />
                                    </button>
                                  ) : (
                                    slot.label
                                  )}
                                </div>
                                <span className={s.docPhotoLabel}>{slot.label}</span>
                              </div>
                            );
                          })}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
            {previewTickets.length > 10 && (
              <button
                type="button"
                className={`${s.btn} ${s.btnOutline} ${s.mt10}`}
                style={{ width: '100%' }}
                onClick={() => setShowAllPreview((v) => !v)}
              >
                {showAllPreview
                  ? 'แสดง 10 รายการแรก'
                  : `ดูทั้งหมด (${previewTickets.length} รายการ)`}
              </button>
            )}
          </section>
        </div>
        {photoPreviewDialog}
        <Snackbar
          open={Boolean(toast)}
          autoHideDuration={2500}
          onClose={() => setToast(null)}
          message={toast}
        />
      </McPageShell>
    );
  }

  return (
    <McPageShell
      title="รายงาน Real-time แยกประเภทงาน"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* Top Filter & Manpower Strip matching 09.png */}
      <Stack spacing={1.5} sx={{ mb: 2.5 }}>
        <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap alignItems="center">
          <Select
            size="small"
            value={periodType}
            onChange={(e) => setPeriodType(e.target.value)}
            sx={{ minWidth: 120, borderRadius: '10px', bgcolor: '#ffffff' }}
          >
            <MenuItem value="monthly">รายเดือน</MenuItem>
            <MenuItem value="daily">รายวัน</MenuItem>
            <MenuItem value="yearly">รายปี</MenuItem>
          </Select>

          <TextField
            size="small"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#ffffff' } }}
          />

          <Typography variant="subtitle1" sx={{ fontWeight: 800, px: 1 }}>
            ธันวาคม 2569
          </Typography>

          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
            ส่วนงาน
          </Typography>

          <Select
            size="small"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            sx={{ minWidth: 185, borderRadius: '10px', bgcolor: '#ffffff' }}
          >
            <MenuItem value="all">รวมทั้งแผนกเทคนิค</MenuItem>
            <MenuItem value="maint">ส่วนงานซ่อมบำรุงเทคนิค</MenuItem>
            <MenuItem value="asrs">ส่วนงาน Support ASRS</MenuItem>
          </Select>

          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              px: 1.5,
              py: 0.5,
              borderRadius: '10px',
              bgcolor: '#eef9f2',
              border: '1px solid #bce2cb',
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.greenText }}>
              กำลังพลเทคนิคซ่อมบำรุง
            </Typography>
            <TextField
              size="small"
              type="number"
              value={techCount}
              onChange={(e) => setTechCount(Number(e.target.value) || 1)}
              onBlur={handleSaveManpower}
              sx={{
                width: 60,
                '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#ffffff', height: 30 },
              }}
            />
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              คน
            </Typography>
          </Box>

          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              px: 1.5,
              py: 0.5,
              borderRadius: '10px',
              bgcolor: MC_COLORS.purpleSoft,
              border: `1px solid ${MC_COLORS.purpleBorder}`,
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.purpleText }}>
              กำลังพลเทคนิค Support ASRS
            </Typography>
            <TextField
              size="small"
              type="number"
              value={asrsCount}
              onChange={(e) => setAsrsCount(Number(e.target.value) || 1)}
              onBlur={handleSaveManpower}
              sx={{
                width: 60,
                '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#ffffff', height: 30 },
              }}
            />
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              คน
            </Typography>
          </Box>
        </Stack>

        <Grid container spacing={1.25}>
          {[
            { key: 'line', label: 'สรุป KPI ส่ง LINE', icon: 'solar:file-text-bold' as const, dark: false },
            { key: 'report-pdf', label: 'ส่งออก PDF', icon: 'eva:cloud-download-fill' as const, dark: false },
            { key: 'monthly-png', label: 'ดาวน์โหลดสรุปเดือน PNG', icon: 'solar:inbox-in-bold' as const, dark: false },
            { key: 'excel', label: 'ส่งออก Excel', icon: 'solar:chart-square-outline' as const, dark: false },
            { key: 'dashboard', label: 'Dashboard ผู้บริหาร', icon: 'solar:monitor-bold' as const, dark: true },
          ].map((btn) => (
            <Grid key={btn.key} size={{ xs: 6, sm: 4, lg: 'grow' }}>
              <Button
                fullWidth
                size="small"
                disabled={exporting !== null}
                startIcon={<Iconify icon={btn.icon} width={16} />}
                onClick={() => {
                  void handleTopAction(btn.key, btn.label);
                }}
                sx={
                  btn.dark
                    ? { ...mcDarkBtnSx, minHeight: 40, py: 1, whiteSpace: 'nowrap' }
                    : {
                        ...mcOutlinedBtnSx,
                        minHeight: 40,
                        color: MC_COLORS.greenText,
                        py: 1,
                        whiteSpace: 'nowrap',
                      }
                }
              >
                {btn.label}
              </Button>
            </Grid>
          ))}
        </Grid>
      </Stack>

      {/* Dark Green REAL-TIME REPORT Bar matching 13.png */}
      <Box
        sx={{
          bgcolor: MC_COLORS.greenDark,
          color: '#ffffff',
          borderRadius: '16px',
          px: 2.5,
          py: 1.5,
          mb: 2,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Typography sx={{ fontWeight: 800, fontSize: 13, letterSpacing: '0.06em' }}>
          <Box component="span" sx={{ color: '#4ade80', mr: 1 }}>●</Box>
          REAL-TIME REPORT
        </Typography>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box sx={{ px: 2, py: 0.75, borderRadius: '10px', bgcolor: '#ffffff', color: MC_COLORS.textPrimary, fontSize: 13, fontWeight: 700 }}>
            ธันวาคม 2569 · รวมทั้งแผนกเทคนิค
          </Box>
          <Typography variant="caption" sx={{ opacity: 0.8 }}>อัปเดตอัตโนมัติทุก 30 วินาที</Typography>
        </Stack>
      </Box>

      {/* 3 White KPIs + 3 Colored % Cards matching 13.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { label: 'งานทั้งหมด', value: tickets.length, sub: 'รายการ' },
          { label: 'กำลังดำเนินการ', value: inProgressCount, sub: `${tickets.length ? Math.round((inProgressCount / tickets.length) * 100) : 0}% ของงานทั้งหมด` },
          { label: 'ปิดงานสำเร็จ', value: closedJobsCount, sub: `ประสิทธิภาพ ${closedPercent}%` },
        ].map((k) => (
          <Grid key={k.label} size={{ xs: 12, md: 4 }}>
            <Box sx={{ ...mcCardSx, p: 2.5 }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>{k.label}</Typography>
              <Typography variant="h3" sx={{ fontWeight: 800, my: 0.5 }}>{k.value}</Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.greenMid, fontWeight: 600 }}>{k.sub}</Typography>
            </Box>
          </Grid>
        ))}

        {sectionCards.map((c) => (
          <Grid key={c.title} size={{ xs: 12, md: 4 }}>
            <Box sx={{ p: 2.5, borderRadius: '16px', bgcolor: c.bg, border: `1.5px solid ${c.border}` }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>เปอร์เซ็นต์งาน</Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800, color: c.color }}>{c.title}</Typography>
                </Box>
                <Typography variant="h4" sx={{ fontWeight: 800, color: c.color }}>{c.pct}</Typography>
              </Stack>
              <Typography variant="caption" sx={{ display: 'block', mt: 1.25, color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                {c.meta}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* Bar & Donut Charts matching 13.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>ปริมาณงานแยกตามประเภท</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ข้อมูลแบบ Real-time · ธันวาคม 2569 · รวมทั้งแผนกเทคนิค
            </Typography>
            <Stack spacing={2} sx={{ mt: 2.5 }}>
              {CATEGORY_SUMMARY.map((cat) => (
                <Stack key={cat.name} direction="row" spacing={1.5} alignItems="center">
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: cat.color, flexShrink: 0 }} />
                  <Typography variant="body2" sx={{ width: 150, fontWeight: 600, flexShrink: 0 }}>
                    {cat.name}
                  </Typography>
                  <Box sx={{ flexGrow: 1 }}>
                    <LinearProgress
                      variant="determinate"
                      value={cat.percent}
                      sx={{
                        height: 10,
                        borderRadius: 99,
                        bgcolor: '#edf1ee',
                        '& .MuiLinearProgress-bar': { bgcolor: cat.color, borderRadius: 99 },
                      }}
                    />
                  </Box>
                  <Typography variant="body2" sx={{ width: 26, textAlign: 'right', fontWeight: 800 }}>
                    {cat.count}
                  </Typography>
                  <Typography variant="caption" sx={{ width: 34, textAlign: 'right', color: MC_COLORS.textSecondary }}>
                    {cat.percent}%
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>สัดส่วนประเภทงาน</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ภาพรวมทุกสถานะ
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} alignItems="center" justifyContent="center" sx={{ mt: 2.5 }}>
              <McDonutChart
                size={156}
                thickness={22}
                trackColor="#edf1ee"
                textColor={MC_COLORS.textPrimary}
                subTextColor={MC_COLORS.textSecondary}
                centerLabel={`${totalCategoryCount}`}
                centerSublabel="งานทั้งหมด"
                segments={CATEGORY_SUMMARY.map((c) => ({ value: c.count, color: c.color, label: c.name }))}
              />
              <Stack spacing={1} sx={{ minWidth: 155 }}>
                {CATEGORY_SUMMARY.map((c) => (
                  <Stack key={c.name} direction="row" justifyContent="space-between" alignItems="center" spacing={1.5}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: c.color }} />
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>{c.name}</Typography>
                    </Stack>
                    <Typography variant="caption" sx={{ fontWeight: 800 }}>{c.count}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Stack>
          </Box>
        </Grid>
      </Grid>

      {/* LINE Executive Report Card matching 09-10.png */}
      <Box
        sx={{
          ...mcCardSx,
          p: 3,
          mb: 3,
          background: 'linear-gradient(180deg, #fffdf4 0%, #f7fbf8 100%)',
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1.5}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.08em' }}>
              MONTHLY KPI · LINE EXECUTIVE REPORT
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.25 }}>
              สรุป KPI ประจำเดือน สำหรับส่ง LINE
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ระบบเรียบเรียงจากข้อมูลงานจริงในระบบ สามารถแก้ไขข้อความก่อนคัดลอกส่งทาง LINE ได้
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="solar:restart-bold" width={16} />}
              onClick={() => {
                setLineText(generatedLineText);
                setToast('สร้างข้อความสรุปใหม่แล้ว');
              }}
              sx={mcOutlinedBtnSx}
            >
              สร้างใหม่
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="solar:download-bold" width={16} />}
              onClick={handleDownloadLineText}
              sx={mcOutlinedBtnSx}
            >
              ดาวน์โหลดเอกสาร
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon="solar:copy-bold" width={16} />}
              onClick={handleCopyLine}
              sx={mcDarkBtnSx}
            >
              คัดลอกสำหรับ LINE
            </Button>
          </Stack>
        </Stack>

        <TextField
          fullWidth
          multiline
          minRows={10}
          value={lineText}
          onChange={(e) => setLineText(e.target.value)}
          sx={{
            '& .MuiOutlinedInput-root': {
              bgcolor: '#ffffff',
              borderRadius: '14px',
              fontSize: 13.5,
              lineHeight: 1.7,
            },
          }}
        />
      </Box>

      {/* Export Job Document Report Card matching 11-12.png */}
      <Box sx={{ ...mcCardSx, p: 3, mb: 3, bgcolor: '#fdfdf7' }}>
        <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.08em' }}>
          EXPORT JOB DOCUMENT REPORT
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.25 }}>
          ส่งออกรายงานใบแจ้งซ่อมพร้อมรูปภาพ
        </Typography>
        <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
          กำหนดวันที่หรือเดือน สถานะ และประเภทงานได้จากหัวข้อนี้โดยตรง
        </Typography>

        <Box sx={{ p: 2, mt: 2, borderRadius: '14px', bgcolor: '#ffffff', border: `1px solid ${MC_COLORS.cardBorder}` }}>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Select
              size="small"
              value={reportPeriod}
              onChange={(e) => setReportPeriod(e.target.value as 'all' | 'monthly' | 'range')}
              sx={{ minWidth: 130, borderRadius: '10px' }}
            >
              <MenuItem value="all">ทั้งหมด</MenuItem>
              <MenuItem value="monthly">รายเดือน</MenuItem>
              <MenuItem value="range">ช่วงวันที่</MenuItem>
            </Select>
            {reportPeriod === 'monthly' && (
              <TextField
                size="small"
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            )}
            {reportPeriod === 'range' && (
              <>
                <TextField
                  size="small"
                  type="date"
                  label="จากวันที่"
                  value={reportFrom}
                  onChange={(e) => setReportFrom(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
                <TextField
                  size="small"
                  type="date"
                  label="ถึงวันที่"
                  value={reportTo}
                  onChange={(e) => setReportTo(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </>
            )}
            <Box sx={{ px: 1.75, py: 0.75, borderRadius: '10px', bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 700, fontSize: 13 }}>
              {reportPeriodLabel}
            </Box>
          </Stack>
        </Box>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          alignItems={{ md: 'flex-end' }}
          justifyContent="space-between"
          sx={{ mt: 2 }}
        >
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ส่วนงาน</Typography>
              <Select
                size="small"
                value={reportSection}
                onChange={(e) => setReportSection(e.target.value)}
                sx={{ minWidth: 170, borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                {REPORT_SECTION_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                ))}
              </Select>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>สถานะงาน</Typography>
              <Select
                size="small"
                value={reportStatus}
                onChange={(e) => setReportStatus(e.target.value as 'all' | TicketStatus)}
                sx={{ minWidth: 120, borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                {REPORT_STATUS_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                ))}
              </Select>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ประเภทงาน</Typography>
              <Select
                size="small"
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value)}
                sx={{ minWidth: 140, borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                <MenuItem value="all">ทุกประเภทงาน</MenuItem>
                {reportCategoryOptions.map((category) => (
                  <MenuItem key={category} value={category}>{category}</MenuItem>
                ))}
              </Select>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.25} alignItems="center">
            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
              พบ {reportTickets.length} Job
            </Typography>
            <Button
              variant="contained"
              disabled={exporting !== null}
              startIcon={<Iconify icon="eva:cloud-download-fill" width={18} />}
              onClick={() => void handleTopAction('report-pdf', 'ส่งออก PDF')}
              sx={mcDarkBtnSx}
            >
              Export PDF
            </Button>
            <Button
              variant="contained"
              disabled={exporting !== null}
              startIcon={<Iconify icon="solar:download-bold" width={18} />}
              onClick={() => void handleTopAction('report-png', 'ดาวน์โหลดรูป PNG')}
              sx={mcPrimaryBtnSx}
            >
              Export รูปภาพ
            </Button>
          </Stack>
        </Stack>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          alignItems={{ sm: 'center' }}
          justifyContent="space-between"
          sx={{ mt: 2.5 }}
        >
          <TextField
            size="small"
            placeholder="ค้นหาเลขใบงาน อาการ ผู้แจ้ง ประเภทงาน สถานะ"
            value={previewSearch}
            onChange={(e) => setPreviewSearch(e.target.value)}
            sx={{
              width: { xs: '100%', sm: 380 },
              '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#ffffff' },
            }}
          />
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
            แสดง {visiblePreviewTickets.length} จาก {previewTickets.length} รายการ
          </Typography>
        </Stack>

        {/* Preview Doc Card matching 12.png */}
        <Box
          sx={{
            mt: 1.5,
            p: 2.5,
            borderRadius: '16px',
            bgcolor: '#ffffff',
            border: `1px solid ${MC_COLORS.cardBorder}`,
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                component="img"
                src="/logo/global-logo.png"
                alt="Global House"
                sx={{ width: 100, height: 'auto', display: 'block', flexShrink: 0 }}
              />
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>รายงานใบแจ้งซ่อมพร้อมรูปภาพ</Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                  ศูนย์กระจายสินค้า · {reportPeriodLabel} · {reportSectionLabel} · {reportStatusLabel}
                  {reportCategory !== 'all' ? ` · ${reportCategory}` : ''}
                </Typography>
              </Box>
            </Stack>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: MC_COLORS.greenDark, whiteSpace: 'nowrap' }}>
              {reportTickets.length} Job
            </Typography>
          </Stack>

          {previewTickets.length === 0 ? (
            <Box
              sx={{
                py: 6,
                borderRadius: '12px',
                border: `1px dashed ${MC_COLORS.cardBorder}`,
                textAlign: 'center',
                color: MC_COLORS.textSecondary,
                fontWeight: 600,
              }}
            >
              {reportTickets.length === 0
                ? 'ไม่พบงานตามเงื่อนไขที่เลือก'
                : 'ไม่พบงานที่ตรงกับคำค้นหา'}
            </Box>
          ) : (
            <Box
              sx={{
                border: `1px solid ${MC_COLORS.cardBorder}`,
                borderRadius: '12px',
                overflow: 'hidden',
                bgcolor: '#ffffff',
              }}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1.15fr 2.1fr 1.05fr 0.95fr 32px',
                  gap: 1.5,
                  px: 2,
                  py: 1.25,
                  bgcolor: '#f3f6f4',
                  borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: MC_COLORS.textPrimary,
                }}
              >
                <span>ใบงาน / วันที่แจ้ง</span>
                <span>ปัญหา / ผู้แจ้ง</span>
                <span>ประเภทงาน</span>
                <span>สถานะ</span>
                <span />
              </Box>

              {visiblePreviewTickets.map((ticket) => {
                const st = TICKET_STATUS_META[ticket.status];
                const expanded = expandedPreviewId === ticket.id;
                return (
                  <Box
                    key={ticket.id}
                    sx={{
                      borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                      '&:last-of-type': { borderBottom: 0 },
                    }}
                  >
                    <Box
                      role="button"
                      tabIndex={0}
                      aria-expanded={expanded}
                      onClick={() => setExpandedPreviewId(expanded ? null : ticket.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setExpandedPreviewId(expanded ? null : ticket.id);
                        }
                      }}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: '1.15fr 2.1fr 1.05fr 0.95fr 32px',
                        gap: 1.5,
                        alignItems: 'center',
                        px: 2,
                        py: 1.75,
                        cursor: 'pointer',
                        bgcolor: expanded ? '#f7fbf8' : '#ffffff',
                        '&:hover': { bgcolor: '#f7fbf8' },
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Box
                          component="button"
                          type="button"
                          aria-label={`คัดลอกเลขใบงาน ${ticket.id}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            void handleCopyTicketId(ticket.id);
                          }}
                          onKeyDown={(event) => event.stopPropagation()}
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.5,
                            p: 0,
                            border: 0,
                            bgcolor: 'transparent',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            fontSize: 14,
                            fontWeight: 800,
                            color: MC_COLORS.greenDark,
                            '&:hover': { color: MC_COLORS.greenMid },
                          }}
                        >
                          {ticket.id}
                          <Iconify icon="solar:copy-bold" width={13} />
                        </Box>
                        <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textMuted }}>
                          {ticket.createdAt}
                        </Typography>
                      </Box>

                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          title={ticket.issue}
                          sx={{
                            fontWeight: 700,
                            fontSize: 13.5,
                            lineHeight: 1.4,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            overflowWrap: 'anywhere',
                            wordBreak: 'break-word',
                          }}
                        >
                          {ticket.issue}
                        </Typography>
                        <Typography
                          variant="caption"
                          noWrap
                          title={`${ticket.reporterName} · ${ticket.reporterDept}`}
                          sx={{ display: 'block', color: MC_COLORS.textSecondary }}
                        >
                          {ticket.reporterName} · {ticket.reporterDept}
                        </Typography>
                      </Box>

                      <Box
                        component="span"
                        sx={{
                          justifySelf: 'start',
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
                        {ticket.category}
                      </Box>

                      <Box
                        component="span"
                        sx={{
                          justifySelf: 'start',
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

                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: MC_COLORS.greenText }}>
                        <Iconify
                          icon={expanded ? 'eva:arrow-ios-downward-fill' : 'eva:arrow-ios-forward-fill'}
                          width={18}
                        />
                      </Box>
                    </Box>

                    {expanded && (
                      <Box sx={{ px: 2, pb: 2, bgcolor: '#fbfcfb' }}>
                        <Grid container spacing={1.25}>
                          {[
                            { label: 'อาการที่พบ', value: ticket.issue },
                            { label: 'ช่างผู้รับงาน', value: ticket.technicianName },
                            { label: 'ระดับความเร่งด่วน', value: ticket.urgency || 'ปกติ' },
                            { label: 'ผู้แจ้ง / แผนก', value: `${ticket.reporterName} · ${ticket.reporterDept}` },
                            { label: 'เบอร์โทร', value: ticket.reporterPhone || '-' },
                            { label: 'สถานที่ (สาขา)', value: ticket.location || '-' },
                            { label: 'โซน', value: ticket.zone || '-' },
                            { label: 'ระยะเวลา', value: ticket.durationText },
                          ].map((cell) => (
                            <Grid
                              key={cell.label}
                              size={{ xs: 12, sm: 6, lg: cell.label === 'อาการที่พบ' ? 12 : 3 }}
                            >
                              <Box
                                sx={{
                                  p: 1.25,
                                  height: '100%',
                                  borderRadius: '10px',
                                  bgcolor: '#ffffff',
                                  border: `1px solid ${MC_COLORS.cardBorder}`,
                                }}
                              >
                                <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                                  {cell.label}
                                </Typography>
                                <Typography
                                  variant="body2"
                                  sx={{ fontWeight: 700, overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                                >
                                  {cell.value}
                                </Typography>
                              </Box>
                            </Grid>
                          ))}
                        </Grid>

                        <Grid container spacing={2} sx={{ mt: 0.5 }}>
                          {[
                            { type: 'reporter_photo' as const, placeholder: 'ไม่มีรูปแจ้งซ่อม', label: 'รูปแจ้งซ่อม' },
                            { type: 'closing_photo' as const, placeholder: 'ยังไม่มีรูปปิดงาน', label: 'รูปหลังซ่อม / ปิดงาน' },
                          ].map((slot) => {
                            const photos = (ticket.photos ?? []).filter((photo) => photo.type === slot.type);
                            return (
                              <Grid key={slot.type} size={{ xs: 12, sm: 6 }}>
                                {photos.length > 0 ? (
                                  <Box
                                    sx={{
                                      display: 'grid',
                                      gridTemplateColumns:
                                        photos.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
                                      gap: 1,
                                    }}
                                  >
                                    {photos.map((photo) => (
                                      <Box
                                        key={photo.id}
                                        component="button"
                                        type="button"
                                        title={photo.fileName}
                                        aria-label={`ดูตัวอย่าง${photo.fileName || slot.label}`}
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          openTicketPhoto(ticket, photo.id);
                                        }}
                                        onKeyDown={(event) => event.stopPropagation()}
                                        sx={{
                                          width: '100%',
                                          p: 0,
                                          border: 0,
                                          bgcolor: 'transparent',
                                          cursor: 'zoom-in',
                                          display: 'block',
                                          borderRadius: '12px',
                                          overflow: 'hidden',
                                        }}
                                      >
                                        <Box
                                          component="img"
                                          src={photo.url}
                                          alt={photo.fileName || slot.label}
                                          sx={{
                                            width: '100%',
                                            height: photos.length > 1 ? 110 : 150,
                                            objectFit: 'cover',
                                            borderRadius: '12px',
                                            border: `1px solid ${MC_COLORS.cardBorder}`,
                                            bgcolor: '#eef1ef',
                                            display: 'block',
                                            transition: 'transform 0.2s ease',
                                            '&:hover': { transform: 'scale(1.03)' },
                                          }}
                                        />
                                      </Box>
                                    ))}
                                  </Box>
                                ) : (
                                  <Box
                                    sx={{
                                      height: 150,
                                      borderRadius: '12px',
                                      bgcolor: '#eef1ef',
                                      border: `1px solid ${MC_COLORS.cardBorder}`,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: MC_COLORS.textMuted,
                                      fontWeight: 600,
                                    }}
                                  >
                                    {slot.placeholder}
                                  </Box>
                                )}
                                <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', mt: 0.75, fontWeight: 700 }}>
                                  {slot.label}
                                </Typography>
                              </Grid>
                            );
                          })}
                        </Grid>
                      </Box>
                    )}
                  </Box>
                );
              })}
              {previewTickets.length > 10 && (
                <Box sx={{ py: 1.25, textAlign: 'center' }}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setShowAllPreview((v) => !v)}
                    sx={mcOutlinedBtnSx}
                  >
                    {showAllPreview
                      ? 'แสดง 10 รายการแรก'
                      : `ดูทั้งหมด (${previewTickets.length} รายการ)`}
                  </Button>
                </Box>
              )}
            </Box>
          )}
        </Box>
      </Box>

      {photoPreviewDialog}
      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
