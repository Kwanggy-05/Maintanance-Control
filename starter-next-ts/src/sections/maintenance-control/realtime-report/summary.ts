import type { IconifyProps } from 'src/components/iconify';
import type { RealtimeReportState } from './use-realtime-report';

import { MC_COLORS } from '../theme';

// ----------------------------------------------------------------------

/** The three numbers at the top. Cancelled work is named, so that they add up. */
export function kpiTiles({ kpi }: RealtimeReportState['report']) {
  const openPercent = kpi.total ? Math.round((kpi.pending / kpi.total) * 100) : 0;
  const tiles: { label: string; value: number; hint: string; icon: IconifyProps['icon'] }[] = [
    {
      label: 'งานทั้งหมด',
      value: kpi.total,
      hint: `รวมงานยกเลิก ${kpi.cancelled} งาน`,
      icon: 'solar:file-text-bold',
    },
    {
      label: 'กำลังดำเนินการ',
      value: kpi.pending,
      hint: `${openPercent}% ของงานทั้งหมด`,
      icon: 'solar:clock-circle-bold',
    },
    {
      label: 'ปิดงานสำเร็จ',
      value: kpi.closed,
      hint: `อัตราปิดงาน ${kpi.closeRate}%`,
      icon: 'solar:check-circle-bold',
    },
  ];
  return tiles;
}

const SECTION_LOOK = {
  maint: {
    bg: MC_COLORS.surfaceTint,
    border: MC_COLORS.greenBorder,
    color: MC_COLORS.greenPrimary,
  },
  asrs: {
    bg: MC_COLORS.purpleSoft,
    border: MC_COLORS.purpleBorder,
    color: MC_COLORS.purpleText,
  },
  all: {
    bg: MC_COLORS.yellowSoft,
    border: MC_COLORS.yellowBorder,
    color: MC_COLORS.yellowText,
  },
};

/** The close rate of each section in the filter, and of both together when it has both. */
export function sectionCards({ report, filters, manpower }: RealtimeReportState) {
  const { kpi } = report;
  const sections = report.sections
    .filter(({ key }) => filters.section === 'all' || filters.section === key)
    .map((section) => ({
      ...SECTION_LOOK[section.key],
      key: section.key as 'maint' | 'asrs' | 'all',
      title: section.name,
      percent: section.closedPercent,
      meta: `ทั้งหมด ${section.total} · ปิดแล้ว ${section.closed} · คงค้าง ${section.pending} · ยกเลิก ${section.cancelled}`,
      perPerson: `ปิดได้ ${section.closedPerManpower} งาน/คน`,
      team: section.key === 'maint' ? ('techCount' as const) : ('asrsCount' as const),
      people: section.manpower,
    }));
  if (filters.section !== 'all') return sections;
  const people = manpower.techCount + manpower.asrsCount;
  return [
    ...sections,
    {
      ...SECTION_LOOK.all,
      key: 'all' as const,
      title: 'รวมทั้งแผนกเทคนิค',
      percent: kpi.closeRate,
      meta: `ทั้งหมด ${kpi.total} · ปิดแล้ว ${kpi.closed} · คงค้าง ${kpi.pending} · ยกเลิก ${kpi.cancelled}`,
      perPerson: `ปิดได้ ${people ? Math.round((kpi.closed / people) * 10) / 10 : 0} งาน/คน`,
      team: null,
      people,
    },
  ];
}

/** This year and the four before it, as YYYY. */
export function yearOptions(thisYear: string) {
  return Array.from({ length: 5 }, (_, index) => String(Number(thisYear) - index));
}
