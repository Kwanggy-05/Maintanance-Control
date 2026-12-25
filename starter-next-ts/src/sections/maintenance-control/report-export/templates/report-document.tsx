import type { ReactNode, CSSProperties } from 'react';
import type { RepairTicket } from '../../mock-data';

import { CLAMP_1, CLAMP_2, EXPORT_FONT, ExportDonut } from './parts';
import {
  computeKpi,
  STATUS_LABELS,
  type Manpower,
  CATEGORY_COLORS,
  type SectionKey,
  computeSectionStats,
  computeCategoryStats,
  REPORT_SECTION_OPTIONS,
  formatBuddhistDateTime,
} from '../report-metrics';

// ----------------------------------------------------------------------

export const PDF_JOBS_PER_PAGE = 8;

export type ReportDocProps = {
  tickets: RepairTicket[];
  generatedAt: Date;
  periodLabel: string;
  sectionKey: SectionKey;
  manpower: Manpower;
};

const CARD: CSSProperties = {
  background: '#ffffff',
  borderRadius: 16,
  border: '1px solid #d9e6de',
};

function truncateText(value: string | null | undefined, max: number) {
  const text = (value ?? '').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function sectionLabelFor(sectionKey: SectionKey) {
  return (
    REPORT_SECTION_OPTIONS.find((opt) => opt.value === sectionKey)?.label ?? 'รวมทั้งแผนกเทคนิค'
  );
}

function chunkTickets(tickets: RepairTicket[], size: number) {
  const chunks: RepairTicket[][] = [];
  for (let i = 0; i < tickets.length; i += size) {
    chunks.push(tickets.slice(i, i + size));
  }
  return chunks;
}

function tintedBox(index: number) {
  if (index === 0) {
    return { bg: '#f1faf4', border: '#c6e6d3', color: '#0b4f2d' };
  }
  if (index === 1) {
    return { bg: '#f4f0fd', border: '#ddd0fa', color: '#5b36a8' };
  }
  return { bg: '#fff9e6', border: '#f0cf5b', color: '#9c6e00' };
}

// ----------------------------------------------------------------------

export function ReportPngDocument({
  tickets,
  generatedAt,
  periodLabel,
  sectionKey,
}: ReportDocProps) {
  const kpi = computeKpi(tickets);
  const categories = computeCategoryStats(tickets);
  const generatedText = formatBuddhistDateTime(generatedAt);
  const sectionLabel = sectionLabelFor(sectionKey);
  const inProgressPercent = kpi.total ? Math.round((kpi.pending / kpi.total) * 100) : 0;

  return (
    <div
      style={{
        width: 1600,
        background: '#f4f8f5',
        fontFamily: EXPORT_FONT,
        color: '#103324',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          background: '#0a4a2a',
          color: '#ffffff',
          padding: '26px 36px 24px',
        }}
      >
        <div
          style={{
            color: '#f5c518',
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: '0.1em',
            marginBottom: 8,
          }}
        >
          GLOBAL HOUSE · MAINTENANCE CONTROL
        </div>
        <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.25 }}>
          รายงาน Real-time แยกประเภทงาน
        </div>
        <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.82)', marginTop: 8 }}>
          หน่วยงาน: แผนกเทคนิค · วันที่รายงาน: {generatedText}
        </div>
      </div>

      <div style={{ padding: '26px 34px 36px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 18 }}>
          {[
            { label: 'งานทั้งหมด', value: kpi.total, sub: 'รายการ' },
            {
              label: 'กำลังดำเนินการ',
              value: kpi.pending,
              sub: `${inProgressPercent}% ของงานทั้งหมด`,
            },
            { label: 'ปิดงานสำเร็จ', value: kpi.closed, sub: `ประสิทธิภาพ ${kpi.completionRate}%` },
          ].map((item) => (
            <div key={item.label} style={{ ...CARD, padding: '20px 24px' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#5b6f64' }}>{item.label}</div>
              <div style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.15, margin: '6px 0' }}>
                {item.value}
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#3a6b4d' }}>{item.sub}</div>
            </div>
          ))}
        </div>

        <div style={{ ...CARD, padding: '22px 26px', marginTop: 18 }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>ปริมาณงานแยกตามประเภท</div>
          <div style={{ fontSize: 13, color: '#5b6f64', marginTop: 4 }}>
            ข้อมูลแบบ Real-time · {periodLabel} · {sectionLabel}
          </div>
          <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {categories.length === 0 && (
              <div style={{ fontSize: 14, color: '#7f9288', padding: '12px 0' }}>ไม่พบข้อมูลงาน</div>
            )}
            {categories.map((cat) => (
              <div key={cat.name} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 99,
                    background: cat.color,
                    flexShrink: 0,
                  }}
                />
                <div style={{ width: 190, fontSize: 14, fontWeight: 600, flexShrink: 0 }}>{cat.name}</div>
                <div
                  style={{
                    flexGrow: 1,
                    height: 14,
                    borderRadius: 99,
                    background: '#edf1ee',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(0, Math.min(100, cat.percent))}%`,
                      height: '100%',
                      borderRadius: 99,
                      background: cat.color,
                    }}
                  />
                </div>
                <div style={{ width: 34, textAlign: 'right', fontSize: 14, fontWeight: 800 }}>
                  {cat.count}
                </div>
                <div style={{ width: 48, textAlign: 'right', fontSize: 12, color: '#5b6f64' }}>
                  {Math.round(cat.percent)}%
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ ...CARD, padding: '22px 26px', marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>รายการงาน Real-time</div>
              <div style={{ fontSize: 13, color: '#5b6f64', marginTop: 4 }}>
                แสดง {tickets.length} งาน จาก {tickets.length} รายการ
              </div>
            </div>
          </div>

          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              tableLayout: 'fixed',
              marginTop: 16,
              fontSize: 13,
            }}
          >
            <colgroup>
              <col style={{ width: '3%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '30%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
            </colgroup>
            <thead>
              <tr style={{ background: '#eef3ef', color: '#2d4a3a' }}>
                {['#', 'เลขที่ใบแจ้งซ่อม', 'อาการ / ปัญหา', 'ประเภทงาน', 'สถานะ', 'แจ้งเมื่อ', 'วันที่แจ้ง'].map(
                  (head) => (
                    <th
                      key={head}
                      style={{
                        textAlign: head === '#' || head === 'แจ้งเมื่อ' || head === 'วันที่แจ้ง' ? 'center' : 'left',
                        padding: '10px 8px',
                        fontWeight: 700,
                        fontSize: 12.5,
                      }}
                    >
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {tickets.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: '24px 8px', textAlign: 'center', color: '#7f9288' }}>
                    ไม่พบรายการงาน
                  </td>
                </tr>
              )}
              {tickets.map((ticket, idx) => (
                <tr key={ticket.id} style={{ height: 58, borderTop: '1px solid #e2ece6', verticalAlign: 'middle' }}>
                  <td style={{ padding: '11px 8px', textAlign: 'center', color: '#5b6f64' }}>{idx + 1}</td>
                  <td style={{ padding: '11px 8px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {truncateText(ticket.id, 16)}
                  </td>
                  <td style={{ padding: '8px', minWidth: 0, maxWidth: 0, overflow: 'hidden' }}>
                    <div
                      style={{
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {truncateText(ticket.issue, 40)}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        color: '#7f9288',
                        marginTop: 3,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {truncateText(ticket.location, 26)}
                    </div>
                  </td>
                  <td style={{ padding: '11px 8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {truncateText(ticket.category, 20)}
                  </td>
                  <td style={{ padding: '11px 8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {truncateText(STATUS_LABELS[ticket.status], 16)}
                  </td>
                  <td
                    style={{
                      padding: '11px 8px',
                      textAlign: 'center',
                      color: '#5b6f64',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                    }}
                  >
                    {truncateText(ticket.durationText, 12)}
                  </td>
                  <td
                    style={{
                      padding: '11px 8px',
                      textAlign: 'center',
                      color: '#5b6f64',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {ticket.createdAt.split(' ')[0] ?? '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------

function PdfPage({
  children,
  pageNumber,
  totalPages,
  generatedAt,
  periodLabel,
}: {
  children: ReactNode;
  pageNumber: number;
  totalPages: number;
  generatedAt: Date;
  periodLabel: string;
}) {
  return (
    <div
      data-pdf-page
      style={{
        position: 'relative',
        width: 1275,
        height: 1650,
        boxSizing: 'border-box',
        padding: '42px 48px 68px',
        overflow: 'hidden',
        background: '#ffffff',
        fontFamily: EXPORT_FONT,
        color: '#103324',
      }}
    >
      {children}
      <div
        style={{
          position: 'absolute',
          left: 48,
          right: 48,
          bottom: 22,
          display: 'flex',
          justifyContent: 'space-between',
          paddingTop: 8,
          borderTop: '1px solid #d9e6de',
          fontSize: 10.5,
          color: '#6a7c71',
        }}
      >
        <span style={{ whiteSpace: 'nowrap' }}>
          {formatBuddhistDateTime(generatedAt)} · รายงานงานซ่อม-{periodLabel}
        </span>
        <span style={{ whiteSpace: 'nowrap' }}>
          หน้า {pageNumber}/{totalPages}
        </span>
      </div>
    </div>
  );
}

function PdfSectionCard({
  label,
  title,
  pct,
  meta,
  tint,
}: {
  label: string;
  title: string;
  pct: string;
  meta: string;
  tint: { bg: string; border: string; color: string };
}) {
  return (
    <div
      style={{
        background: tint.bg,
        border: `1.5px solid ${tint.border}`,
        borderRadius: 14,
        padding: '18px 20px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 12, color: '#5b6f64', fontWeight: 600 }}>{label}</div>
          <div style={{ fontSize: 17, fontWeight: 800, color: tint.color, marginTop: 3 }}>{title}</div>
        </div>
        <div style={{ fontSize: 30, fontWeight: 800, color: tint.color }}>{pct}</div>
      </div>
      <div style={{ fontSize: 12.5, color: '#5b6f64', fontWeight: 600, marginTop: 10 }}>{meta}</div>
    </div>
  );
}

export function PdfReportDocument({
  tickets,
  generatedAt,
  periodLabel,
  sectionKey,
  manpower,
}: ReportDocProps) {
  const kpi = computeKpi(tickets);
  const categories = computeCategoryStats(tickets);
  const sectionStats = computeSectionStats(tickets, manpower);
  const includedSections =
    sectionKey === 'all'
      ? sectionStats.filter((s) => s.total > 0).slice(0, 2)
      : sectionStats.filter((s) => s.key === sectionKey);
  const sectionLabel = sectionLabelFor(sectionKey);
  const inProgressPercent = kpi.total ? Math.round((kpi.pending / kpi.total) * 100) : 0;
  const totalManpower = manpower.techCount + manpower.asrsCount;
  const chunks = chunkTickets(tickets, PDF_JOBS_PER_PAGE);
  const totalPages = 1 + chunks.length;

  return (
    <div style={{ background: '#ffffff' }}>
      <PdfPage
        pageNumber={1}
        totalPages={totalPages}
        generatedAt={generatedAt}
        periodLabel={periodLabel}
      >
        <div style={{ textAlign: 'center', fontSize: 30, fontWeight: 800, color: '#0b4d2c' }}>
          รายงาน Real-time แยกประเภทงาน
        </div>

        <div
          style={{
            marginTop: 16,
            background: '#063d22',
            color: '#ffffff',
            borderRadius: 10,
            padding: '13px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>
            <span style={{ color: '#4ade80', marginRight: 8 }}>●</span>
            REAL-TIME REPORT
          </div>
          <div style={{ fontSize: 12, opacity: 0.85, whiteSpace: 'nowrap' }}>
            {periodLabel} · {sectionLabel} · อัปเดตอัตโนมัติทุก 30 วินาที
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14, marginTop: 16 }}>
          {[
            { label: 'งานทั้งหมด', value: kpi.total, sub: 'รายการ' },
            {
              label: 'กำลังดำเนินการ',
              value: kpi.pending,
              sub: `${inProgressPercent}% ของงานทั้งหมด`,
            },
            { label: 'ปิดงานสำเร็จ', value: kpi.closed, sub: `ประสิทธิภาพ ${kpi.completionRate}%` },
          ].map((item) => (
            <div key={item.label} style={{ ...CARD, padding: '16px 18px' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#5b6f64' }}>{item.label}</div>
              <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.15, margin: '4px 0' }}>
                {item.value}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#3a6b4d' }}>{item.sub}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', gap: 14, marginTop: 16 }}>
          <div style={{ ...CARD, padding: '18px 20px' }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>ปริมาณงานแยกตามประเภท</div>
            <div style={{ fontSize: 12, color: '#5b6f64', marginTop: 3 }}>
              ข้อมูลแบบ Real-time · {periodLabel} · {sectionLabel}
            </div>
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 11 }}>
              {categories.length === 0 && (
                <div style={{ fontSize: 13, color: '#7f9288' }}>ไม่พบข้อมูลงาน</div>
              )}
              {categories.map((cat) => (
                <div key={cat.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 99, background: cat.color, flexShrink: 0 }} />
                  <div style={{ width: 140, fontSize: 12, fontWeight: 600, flexShrink: 0, ...CLAMP_1 }}>
                    {cat.name}
                  </div>
                  <div style={{ flexGrow: 1, height: 10, borderRadius: 99, background: '#edf1ee', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.max(0, Math.min(100, cat.percent))}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: cat.color,
                      }}
                    />
                  </div>
                  <div style={{ width: 24, textAlign: 'right', fontSize: 12, fontWeight: 800 }}>{cat.count}</div>
                  <div style={{ width: 36, textAlign: 'right', fontSize: 11, color: '#5b6f64' }}>
                    {Math.round(cat.percent)}%
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ ...CARD, padding: '18px 20px' }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>สัดส่วนประเภทงาน</div>
            <div style={{ fontSize: 12, color: '#5b6f64', marginTop: 3 }}>ภาพรวมทุกสถานะ</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 14 }}>
              <ExportDonut
                size={168}
                thickness={24}
                trackColor="#edf1ee"
                textColor="#103324"
                subTextColor="#5b6f64"
                centerLabel={`${tickets.length}`}
                centerSublabel="งานทั้งหมด"
                segments={categories.map((c) => ({ value: c.count, color: c.color, label: c.name }))}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 120 }}>
                {categories.map((c) => (
                  <div key={c.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: 99, background: c.color }} />
                      <div style={{ fontSize: 11, ...CLAMP_1 }}>{c.name}</div>
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 800 }}>{c.count}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginTop: 16 }}>
          {includedSections.map((stat, idx) => (
            <PdfSectionCard
              key={stat.key}
              label="เปอร์เซ็นต์งาน"
              title={stat.name}
              pct={`${Math.round(stat.closedPercent)}%`}
              meta={`ทั้งหมด ${stat.total} งาน · ปิดแล้ว ${stat.closed} · คงค้าง ${stat.pending} · ${stat.closedPerManpower.toFixed(1)} งาน/คน`}
              tint={tintedBox(idx)}
            />
          ))}
          {sectionKey === 'all' && (
            <PdfSectionCard
              label="เปอร์เซ็นต์รวม"
              title="รวมทั้งแผนกเทคนิค"
              pct={`${Math.round(kpi.completionRate)}%`}
              meta={`ทั้งหมด ${kpi.total} งาน · ปิดแล้ว ${kpi.closed} · กำลังพล ${totalManpower} คน · คงค้าง ${kpi.pending}`}
              tint={tintedBox(2)}
            />
          )}
        </div>
      </PdfPage>

      {chunks.map((chunk, pageIdx) => (
        <PdfPage
          key={`jobs-${pageIdx}`}
          pageNumber={pageIdx + 2}
          totalPages={totalPages}
          generatedAt={generatedAt}
          periodLabel={periodLabel}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#0b4d2c' }}>รายการงาน Real-time</div>
              <div style={{ fontSize: 12.5, color: '#5b6f64', marginTop: 3, whiteSpace: 'nowrap' }}>
                แสดง {chunk.length} จาก {tickets.length} รายการ · {periodLabel} · {sectionLabel}
              </div>
            </div>
          </div>

          {chunk.map((ticket) => {
            const catColor =
              categories.find((c) => c.name === ticket.category)?.color ?? CATEGORY_COLORS[0];
            return (
              <div
                key={ticket.id}
                style={{
                  height: 162,
                  boxSizing: 'border-box',
                  border: '1px solid #dbe8e0',
                  borderRadius: 12,
                  padding: '13px 18px',
                  marginBottom: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  overflow: 'hidden',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        background: '#eaf2ed',
                        color: '#145234',
                        fontSize: 11,
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {ticket.categoryShort}
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, whiteSpace: 'nowrap' }}>{ticket.id}</div>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: '#145234',
                        background: '#eaf2ed',
                        borderRadius: 99,
                        padding: '3px 10px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: 250,
                      }}
                    >
                      {truncateText(ticket.category, 28)}
                    </div>
                    <div style={{ width: 9, height: 9, borderRadius: 99, background: catColor, flexShrink: 0 }} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        borderRadius: 99,
                        padding: '3px 12px',
                        background: '#e8f1eb',
                        color: '#145234',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {STATUS_LABELS[ticket.status]}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#5b6f64', whiteSpace: 'nowrap' }}>
                      {ticket.durationText}
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    fontSize: 15.5,
                    fontWeight: 700,
                    lineHeight: 1.45,
                    overflowWrap: 'anywhere',
                    wordBreak: 'break-word',
                    ...CLAMP_2,
                  }}
                >
                  {truncateText(ticket.issue, 100)}
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: '#7f9288',
                    overflowWrap: 'anywhere',
                    wordBreak: 'break-word',
                    ...CLAMP_1,
                  }}
                >
                  {truncateText(`${ticket.section} · ${ticket.location}`, 80)}
                </div>
              </div>
            );
          })}
        </PdfPage>
      ))}
    </div>
  );
}
