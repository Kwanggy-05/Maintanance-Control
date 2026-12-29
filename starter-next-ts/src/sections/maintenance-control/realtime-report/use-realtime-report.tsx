import type { ReactElement } from 'react';
import type { McToastMessage } from '../toast-message';
import type { ReportFilters } from '../report-export/report-format';
import type { Manpower, JobReport, MonthlySummary, ExecutiveDashboard } from '../types';

import { useState, useEffect } from 'react';

import { copyText } from 'src/utils/copy-text';

import { apiFetch } from 'src/lib/api-client';

import { useReport } from '../use-report';
import { reportPath } from '../report-path';
import { saveManpowerSettings } from '../api-client';
import { toastError, toastWarning } from '../toast-message';
import { MonthlySummaryDocument } from '../report-export/templates/monthly-summary-document';
import { PdfReportDocument, ReportPngDocument } from '../report-export/templates/report-document';
import { ExecutiveDashboardDocument } from '../report-export/templates/executive-dashboard-document';
import {
  filterText,
  buildExcelRows,
  jobReportQuery,
  formatFileTimestamp,
} from '../report-export/report-format';
import {
  mountHidden,
  downloadXlsx,
  loadThumbnails,
  downloadTextFile,
  downloadNodeAsPng,
  downloadPdfFromRoot,
} from '../report-export/render';

// ----------------------------------------------------------------------

/** Long enough to type a two-digit headcount without asking for a report in between. */
const FILTER_DELAY_MS = 250;

export const REFRESH_SECONDS = 30;

export type ReportExport = 'pdf' | 'png' | 'excel' | 'monthly' | 'dashboard' | 'line';

export type RealtimeReportProps = {
  initialFilters: ReportFilters;
  initialReport: JobReport;
  initialManpower: Manpower;
};

/** Draws a document out of sight for as long as `save` needs it. */
async function withDocument(
  element: ReactElement,
  width: number,
  save: (root: HTMLElement) => Promise<void>
) {
  const { root, cleanup } = await mountHidden(element, width);
  try {
    await save(root);
  } finally {
    cleanup();
  }
}

/** The state of the Real-time report page, shared by its desktop and phone layouts. */
export function useRealtimeReport({
  initialFilters,
  initialReport,
  initialManpower,
}: RealtimeReportProps) {
  const [filters, setFilters] = useState(initialFilters);
  const [manpower, setManpower] = useState(initialManpower);
  const [savedManpower, setSavedManpower] = useState(initialManpower);
  // null until someone edits the text, so that a refresh never overwrites what they typed.
  const [lineDraft, setLineDraft] = useState<string | null>(null);
  const [toast, setToast] = useState<McToastMessage | null>(null);
  const [exporting, setExporting] = useState(false);

  const path = reportPath('jobs', { ...jobReportQuery(filters), ...manpower });
  const {
    data: report,
    updatedAt,
    loading,
    failed,
  } = useReport(path, initialReport, {
    delayMs: FILTER_DELAY_MS,
    refreshMs: REFRESH_SECONDS * 1000,
  });

  useEffect(() => {
    if (failed) setToast(toastError('โหลดรายงานไม่สำเร็จ กำลังแสดงข้อมูลชุดก่อนหน้า'));
  }, [failed]);

  const changeFilters = (changed: Partial<ReportFilters>) => {
    setFilters((current) => ({ ...current, ...changed }));
    setLineDraft(null);
  };

  const resetFilters = () => changeFilters(initialFilters);

  const changeManpower = (changed: Partial<Manpower>) => {
    setManpower((current) => ({ ...current, ...changed }));
    setLineDraft(null);
  };

  const saveManpower = async () => {
    const { techCount, asrsCount } = manpower;
    if (techCount === savedManpower.techCount && asrsCount === savedManpower.asrsCount) return;
    try {
      const res = await saveManpowerSettings(manpower);
      if (res.ok) {
        setSavedManpower(manpower);
        setToast('บันทึกกำลังพลแล้ว');
      } else {
        setToast(toastError(res.error));
      }
    } catch (error) {
      setToast(toastError(error instanceof Error ? error.message : 'บันทึกกำลังพลไม่สำเร็จ'));
    }
  };

  const lineText = lineDraft ?? report.lineText;

  // Until the new text arrives, the box still holds the one for the previous filters.
  const lineTextIsOld = () => {
    if (loading) setToast(toastWarning('กำลังโหลดข้อความล่าสุด กรุณาลองอีกครั้ง'));
    if (failed) setToast(toastError('โหลดข้อความล่าสุดไม่สำเร็จ กรุณาเลือกตัวกรองใหม่'));
    return loading || failed;
  };

  const copyLine = async () => {
    if (lineTextIsOld()) return;
    setToast(
      (await copyText(lineText))
        ? 'คัดลอกข้อความสรุป KPI สำหรับส่ง LINE แล้ว'
        : toastError('คัดลอกไม่สำเร็จ กรุณาเลือกข้อความในช่องแล้วคัดลอกเอง')
    );
  };

  const downloadLine = () => {
    if (lineTextIsOld()) return;
    downloadTextFile(lineText, `line-kpi-summary_${formatFileTimestamp(new Date())}.txt`);
    setToast('ดาวน์โหลดเอกสาร .txt แล้ว');
  };

  const copyTicketId = async (id: string) => {
    setToast(
      (await copyText(id))
        ? `คัดลอกเลขใบงาน ${id} แล้ว`
        : toastError('คัดลอกไม่สำเร็จ กรุณาเลือกข้อความแล้วคัดลอกเอง')
    );
  };

  // Each export asks for its own data, so a file always matches the filters on screen.
  const exporters: Record<Exclude<ReportExport, 'line'>, () => Promise<void>> = {
    pdf: async () => {
      const data = await apiFetch<JobReport>(path);
      const generatedAt = new Date();
      // A card shows the first photo of each kind, so the others need not be loaded.
      const photos = data.tickets.flatMap((ticket) =>
        (['reporter_photo', 'closing_photo'] as const).flatMap(
          (type) => ticket.photos?.find((photo) => photo.type === type)?.url ?? []
        )
      );
      const thumbnails = await loadThumbnails(photos);
      await withDocument(
        <PdfReportDocument
          report={data}
          generatedAt={generatedAt}
          filterText={filterText(filters)}
          sectionKey={filters.section}
          manpower={manpower}
          thumbnails={thumbnails}
        />,
        1275,
        (root) =>
          downloadPdfFromRoot(root, `realtime-report_${formatFileTimestamp(generatedAt)}.pdf`)
      );
    },
    png: async () => {
      const data = await apiFetch<JobReport>(path);
      const generatedAt = new Date();
      await withDocument(
        <ReportPngDocument
          report={data}
          generatedAt={generatedAt}
          filterText={filterText(filters)}
        />,
        1600,
        (root) =>
          downloadNodeAsPng(root, {
            width: 1600,
            height: root.scrollHeight,
            fileName: `realtime-report_${formatFileTimestamp(generatedAt)}.png`,
          })
      );
    },
    excel: async () => {
      const { tickets } = await apiFetch<JobReport>(path);
      await downloadXlsx(
        buildExcelRows(tickets),
        `maintenance-jobs_${formatFileTimestamp(new Date())}.xlsx`
      );
    },
    monthly: async () => {
      const { month, section } = filters;
      const data = await apiFetch<MonthlySummary>(
        reportPath('monthly-summary', { month, section })
      );
      await withDocument(<MonthlySummaryDocument data={data} />, 1920, (root) =>
        downloadNodeAsPng(root, {
          width: 1920,
          height: 1080,
          fileName: `monthly-summary_${month}.png`,
        })
      );
    },
    dashboard: async () => {
      const { month, section } = filters;
      const data = await apiFetch<ExecutiveDashboard>(
        reportPath('dashboard', { month, section, ...manpower })
      );
      await withDocument(<ExecutiveDashboardDocument data={data} />, 1920, (root) =>
        downloadNodeAsPng(root, {
          width: 1920,
          height: 1080,
          fileName: `executive-dashboard_${month}.png`,
        })
      );
    },
  };

  const runExport = async (kind: ReportExport) => {
    if (kind === 'line') {
      await copyLine();
      return;
    }
    if (exporting) return;
    setExporting(true);
    try {
      await exporters[kind]();
      setToast('สร้างไฟล์และดาวน์โหลดแล้ว');
    } catch (error) {
      setToast(
        toastError(`ส่งออกไม่สำเร็จ: ${error instanceof Error ? error.message : 'เกิดข้อผิดพลาด'}`)
      );
    } finally {
      setExporting(false);
    }
  };

  return {
    /** Changes with every filter: lists go back to their first rows. */
    path,
    report,
    updatedAt,
    loading,
    failed,
    filters,
    /** YYYY, when the page was opened. */
    thisYear: initialFilters.year,
    changeFilters,
    resetFilters,
    manpower,
    changeManpower,
    saveManpower,
    lineText,
    setLineText: setLineDraft,
    resetLineText: () => setLineDraft(null),
    lineEdited: lineDraft !== null,
    copyLine,
    downloadLine,
    copyTicketId,
    exporting,
    runExport,
    toast,
    setToast,
  };
}

export type RealtimeReportState = ReturnType<typeof useRealtimeReport>;
