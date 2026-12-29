import type { RealtimeReportState } from './use-realtime-report';
import type { ReportFilters } from '../report-export/report-format';

import { Iconify } from 'src/components/iconify';

import { PeriodDates } from './period-picker';
import { ManpowerField } from './manpower-field';
import { ReportExportMenu } from './export-menu';
import { MobileJobList } from './mobile-job-list';
import { McPageShell } from '../components/mc-shell';
import { McDonutChart } from '../components/mc-charts';
import { REFRESH_SECONDS } from './use-realtime-report';
import { MC_COLORS, TICKET_STATUS_META } from '../theme';
import { kpiTiles, yearOptions, sectionCards } from './summary';
import { s, MobileFlag, MobilePageHead } from '../mobile/mobile-ui';
import {
  periodText,
  withCategoryColors,
  REPORT_PERIOD_OPTIONS,
  REPORT_SECTION_OPTIONS,
} from '../report-export/report-format';

// ----------------------------------------------------------------------

type Props = { report: RealtimeReportState };

function MobileFilters({ report }: Props) {
  const { filters, changeFilters, resetFilters, loading, failed } = report;

  const select = (
    key: 'period' | 'year' | 'section' | 'status' | 'category',
    label: string,
    options: { value: string; label: string }[]
  ) => (
    <select
      className={s.miniSelect}
      aria-label={label}
      value={filters[key]}
      onChange={(event) => changeFilters({ [key]: event.target.value } as Partial<ReportFilters>)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  let scope = periodText(filters);
  if (loading) scope = 'กำลังโหลด...';
  if (failed) scope = 'โหลดไม่สำเร็จ กำลังแสดงข้อมูลชุดก่อนหน้า';

  return (
    <div className={`${s.card} ${s.cardPad} ${s.rtFilter}`}>
      <div className={`${s.grid2} ${s.mb10}`}>
        {select('period', 'ช่วงเวลา', REPORT_PERIOD_OPTIONS)}
        <PeriodDates report={report} className={s.miniInput} />
        {filters.period === 'yearly' &&
          select(
            'year',
            'ปี',
            yearOptions(report.thisYear).map((year) => ({
              value: year,
              label: `ปี ${Number(year) + 543}`,
            }))
          )}
        {select('section', 'ส่วนงาน', REPORT_SECTION_OPTIONS)}
        {select('status', 'สถานะงาน', [
          { value: 'all', label: 'ทุกสถานะ' },
          ...Object.entries(TICKET_STATUS_META).map(([value, meta]) => ({
            value,
            label: meta.label,
          })),
        ])}
        {select('category', 'ประเภทงาน', [
          { value: 'all', label: 'ทุกประเภทงาน' },
          ...report.report.categoryNames.map((name) => ({ value: name, label: name })),
        ])}
        <button type="button" className={`${s.btn} ${s.btnOutline}`} onClick={resetFilters}>
          ล้างตัวกรอง
        </button>
      </div>
      <p
        role="status"
        className={s.small}
        style={{ marginBottom: 10, fontWeight: 700, color: MC_COLORS.greenText }}
      >
        {scope}
      </p>
      <ReportExportMenu report={report} fullWidth />
    </div>
  );
}

export function MobileRealtimeReport({ report }: Props) {
  const categories = withCategoryColors(report.report.categories);

  return (
    <McPageShell hideHeader title="รายงาน Real-time" subtitle="รายงานและวิเคราะห์">
      <div className={s.root}>
        <MobilePageHead
          title="รายงาน Real-time"
          subtitle="ตัวกรองชุดเดียวใช้กับทั้งหน้าและทุกไฟล์ที่ส่งออก"
          flags={
            <MobileFlag tone="green">
              <span className={s.liveDot} />
              อัปเดตอัตโนมัติทุก {REFRESH_SECONDS} วินาที
            </MobileFlag>
          }
        />

        <MobileFilters report={report} />

        <div className={s.rtKpis}>
          {kpiTiles(report.report).map((tile) => (
            <div key={tile.label} className={s.rtKpi}>
              <div className={s.rtKpiHead}>
                <span className={s.rtKpiIc}>
                  <Iconify icon={tile.icon} width={13} />
                </span>
                <span className={s.rtKpiLabel}>{tile.label}</span>
              </div>
              <b>{tile.value}</b>
              <small>{tile.hint}</small>
            </div>
          ))}
        </div>

        <div className={s.sectionPctRow}>
          {sectionCards(report).map((card) => (
            <div
              key={card.key}
              className={s.sectionPctCard}
              style={{ background: card.bg, border: `1.5px solid ${card.border}` }}
            >
              <p style={{ color: card.color }}>{card.title}</p>
              <strong style={{ color: card.color }}>{card.percent}%</strong>
              <small>{card.meta}</small>
              <small className={s.mt10}>
                {card.team ? (
                  <ManpowerField report={report} team={card.team} label={`กำลังพล${card.title}`} />
                ) : (
                  `กำลังพล ${card.people} คน`
                )}
              </small>
              <small>{card.perPerson}</small>
            </div>
          ))}
        </div>

        {categories.length > 0 && (
          <section className={`${s.card} ${s.cardPad} ${s.mb12}`}>
            <h2 className={`${s.cardTitle} ${s.mb12}`}>สัดส่วนตามประเภทงาน</h2>
            <div className={s.shareBody}>
              <McDonutChart
                size={116}
                thickness={15}
                trackColor={MC_COLORS.neutralSoft}
                textColor={MC_COLORS.textPrimary}
                subTextColor={MC_COLORS.textSecondary}
                centerLabel={`${report.report.kpi.total}`}
                centerSublabel="งานทั้งหมด"
                segments={categories.map((category) => ({
                  value: category.count,
                  color: category.color,
                  label: category.name,
                }))}
              />
              <div className={s.shareLegend}>
                {categories.map((category) => (
                  <div key={category.name}>
                    <i style={{ background: category.color }} />
                    <span>{category.name}</span>
                    <b className={s.num}>
                      {category.count} ({category.percent}%)
                    </b>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        <MobileJobList report={report} />

        <section className={s.lineCard}>
          <h2 className={s.cardTitle}>สรุป KPI สำหรับส่ง LINE</h2>
          <p className={`${s.sectionSub} ${s.mb10}`}>
            ตามช่วงเวลาและส่วนงานที่เลือก แก้ไขก่อนคัดลอกได้
          </p>
          <textarea
            className={s.linePreview}
            rows={9}
            value={report.lineText}
            onChange={(event) => report.setLineText(event.target.value)}
            aria-label="ข้อความสรุป KPI สำหรับส่ง LINE"
          />
          <div className={`${s.row} ${s.mt10}`}>
            <button
              type="button"
              className={`${s.btn} ${s.btnDark} ${s.grow}`}
              onClick={() => void report.copyLine()}
            >
              <Iconify icon="solar:copy-bold" width={17} />
              คัดลอก
            </button>
            {report.lineEdited && (
              <button
                type="button"
                className={`${s.btn} ${s.btnOutline}`}
                style={{ width: 44, padding: 0 }}
                onClick={report.resetLineText}
                aria-label="ใช้ข้อความล่าสุด"
              >
                <Iconify icon="solar:restart-bold" width={18} />
              </button>
            )}
            <button
              type="button"
              className={`${s.btn} ${s.btnOutline}`}
              style={{ width: 44, padding: 0 }}
              onClick={report.downloadLine}
              aria-label="ดาวน์โหลดข้อความเป็นไฟล์ .txt"
            >
              <Iconify icon="solar:download-bold" width={18} />
            </button>
          </div>
        </section>
      </div>
    </McPageShell>
  );
}
