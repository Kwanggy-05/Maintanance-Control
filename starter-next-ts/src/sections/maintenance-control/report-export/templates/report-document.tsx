import type { ReactNode, CSSProperties } from 'react';
import type { RepairTicket } from '../../mock-data';
import type { Manpower, JobReport, ReportSection } from '../../types';

import { CLAMP_1, CLAMP_2, EXPORT_FONT, ExportDonut } from './parts';
import {
  paginate,
  STATUS_LABELS,
  withCategoryColors,
  formatBuddhistDateTime,
} from '../report-format';

// ----------------------------------------------------------------------

/** A taller image is shrunk by the browser until it cannot be read. */
const PNG_MAX_ROWS = 200;

const PDF_LIST_HEIGHT = 1460;
const PDF_CARD_GAP = 10;
const PDF_CARD_HEIGHT = 150;
const PDF_PHOTO_CARD_HEIGHT = 272;

export type ReportDocProps = {
  report: JobReport;
  generatedAt: Date;
  /** The filters in words. Every document says what it covers. */
  filterText: string;
};

type PdfReportProps = ReportDocProps & {
  sectionKey: ReportSection;
  manpower: Manpower;
  /** Small copies of the ticket photos, by their address. */
  thumbnails: Map<string, string>;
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
  report,
  generatedAt,
  filterText,
}: ReportDocProps) {
  const { tickets, kpi } = report;
  const categories = withCategoryColors(report.categories);
  const generatedText = formatBuddhistDateTime(generatedAt);
  const shownTickets = tickets.slice(0, PNG_MAX_ROWS);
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
            { label: 'งานทั้งหมด', value: kpi.total, sub: `รวมงานยกเลิก ${kpi.cancelled} งาน` },
            {
              label: 'กำลังดำเนินการ',
              value: kpi.pending,
              sub: `${inProgressPercent}% ของงานทั้งหมด`,
            },
            { label: 'ปิดงานสำเร็จ', value: kpi.closed, sub: `อัตราปิดงาน ${kpi.closeRate}%` },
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
            {filterText}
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
                แสดง {shownTickets.length} จาก {tickets.length} งาน
                {tickets.length > shownTickets.length && ' · ดูครบทุกงานได้ในไฟล์ PDF หรือ Excel'}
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
              <col style={{ width: '28%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
            </colgroup>
            <thead>
              <tr style={{ background: '#eef3ef', color: '#2d4a3a' }}>
                {['#', 'เลขที่ใบแจ้งซ่อม', 'อาการ / ปัญหา', 'ประเภทงาน', 'สถานะ', 'ระยะเวลา', 'วันที่แจ้ง'].map(
                  (head) => (
                    <th
                      key={head}
                      style={{
                        textAlign: head === '#' || head === 'ระยะเวลา' || head === 'วันที่แจ้ง' ? 'center' : 'left',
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
              {shownTickets.map((ticket, idx) => (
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
                      {ticket.issue}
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
                    {STATUS_LABELS[ticket.status]}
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
                    {ticket.durationText}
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
}: {
  children: ReactNode;
  pageNumber: number;
  totalPages: number;
  generatedAt: Date;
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
          รายงานใบแจ้งซ่อม · ข้อมูล ณ {formatBuddhistDateTime(generatedAt)}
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

const PHOTO_SLOTS = [
  { type: 'reporter_photo', label: 'รูปแจ้งซ่อม', none: 'ไม่มีรูปแจ้งซ่อม' },
  { type: 'closing_photo', label: 'รูปหลังซ่อม', none: 'ยังไม่มีรูปหลังซ่อม' },
] as const;

function PdfPhotos({
  ticket,
  thumbnails,
}: {
  ticket: RepairTicket;
  thumbnails: Map<string, string>;
}) {
  return (
    <div style={{ display: 'flex', gap: 12, flexShrink: 0 }}>
      {PHOTO_SLOTS.map((slot) => {
        const photos = (ticket.photos ?? []).filter((photo) => photo.type === slot.type);
        const src = photos.length ? thumbnails.get(photos[0].url) : undefined;
        return (
          <div key={slot.type} style={{ width: 236 }}>
            <div
              style={{
                height: 178,
                borderRadius: 8,
                overflow: 'hidden',
                background: '#edf1ee',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                color: '#6a7c71',
              }}
            >
              {src ? (
                <img
                  src={src}
                  alt={slot.label}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              ) : photos.length ? (
                'เปิดรูปไม่ได้'
              ) : (
                slot.none
              )}
            </div>
            <div style={{ fontSize: 11.5, color: '#5b6f64', textAlign: 'center', marginTop: 5 }}>
              {slot.label}
              {photos.length > 1 && ` (1 จาก ${photos.length} รูป)`}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PdfTicketCard({
  ticket,
  color,
  thumbnails,
}: {
  ticket: RepairTicket;
  color: string;
  thumbnails: Map<string, string>;
}) {
  const hasPhotos = Boolean(ticket.photos?.length);
  const facts = [
    ['วันที่แจ้ง', ticket.createdAt],
    ['ปิดงาน', ticket.closedAt || '-'],
    ['ผู้แจ้ง', `${ticket.reporterName} · ${ticket.reporterDept}`],
    ['ช่าง', ticket.technicianName || '-'],
    ['สถานที่', ticket.location || '-'],
    ['ส่วนงาน', ticket.section],
  ];
  return (
    <div
      style={{
        height: hasPhotos ? PDF_PHOTO_CARD_HEIGHT : PDF_CARD_HEIGHT,
        boxSizing: 'border-box',
        border: '1px solid #dbe8e0',
        borderRadius: 12,
        padding: '12px 18px',
        marginBottom: PDF_CARD_GAP,
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 26, fontSize: 12.5 }}>
        <div style={{ width: 10, height: 10, borderRadius: 99, background: color, flexShrink: 0 }} />
        <div style={{ fontSize: 15, fontWeight: 800, whiteSpace: 'nowrap' }}>{ticket.id}</div>
        <div style={{ color: '#5b6f64', flex: 1, minWidth: 0, ...CLAMP_1 }}>{ticket.category}</div>
        <div
          style={{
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
        <div style={{ fontWeight: 700, color: '#5b6f64', whiteSpace: 'nowrap' }}>
          {ticket.durationText}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 20, marginTop: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 15.5,
              fontWeight: 700,
              lineHeight: 1.45,
              ...(hasPhotos ? { ...CLAMP_2, WebkitLineClamp: 3 } : CLAMP_1),
            }}
          >
            {ticket.issue}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: hasPhotos ? 'minmax(0, 1fr)' : 'repeat(3, minmax(0, 1fr))',
              gap: hasPhotos ? '2px 16px' : '6px 16px',
              marginTop: 8,
              fontSize: 12,
              lineHeight: 1.45,
            }}
          >
            {facts.map(([label, value]) => (
              <div key={label} style={CLAMP_1}>
                <span style={{ color: '#6a7c71' }}>{label}: </span>
                <span style={{ fontWeight: 600 }}>{value}</span>
              </div>
            ))}
          </div>
        </div>
        {hasPhotos && <PdfPhotos ticket={ticket} thumbnails={thumbnails} />}
      </div>
    </div>
  );
}

export function PdfReportDocument({
  report,
  generatedAt,
  filterText,
  sectionKey,
  manpower,
  thumbnails,
}: PdfReportProps) {
  const { tickets, kpi } = report;
  const categories = withCategoryColors(report.categories);
  const includedSections =
    sectionKey === 'all'
      ? report.sections.filter((s) => s.total > 0).slice(0, 2)
      : report.sections.filter((s) => s.key === sectionKey);
  const inProgressPercent = kpi.total ? Math.round((kpi.pending / kpi.total) * 100) : 0;
  const totalManpower = manpower.techCount + manpower.asrsCount;
  const chunks = paginate(
    tickets,
    (ticket) =>
      PDF_CARD_GAP + (ticket.photos?.length ? PDF_PHOTO_CARD_HEIGHT : PDF_CARD_HEIGHT),
    PDF_LIST_HEIGHT
  );
  const totalPages = 1 + chunks.length;

  return (
    <div style={{ background: '#ffffff' }}>
      <PdfPage
        pageNumber={1}
        totalPages={totalPages}
        generatedAt={generatedAt}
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
            REAL-TIME REPORT
          </div>
          <div style={{ fontSize: 12, opacity: 0.85, whiteSpace: 'nowrap' }}>
            ข้อมูล ณ {formatBuddhistDateTime(generatedAt)}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14, marginTop: 16 }}>
          {[
            { label: 'งานทั้งหมด', value: kpi.total, sub: `รวมงานยกเลิก ${kpi.cancelled} งาน` },
            {
              label: 'กำลังดำเนินการ',
              value: kpi.pending,
              sub: `${inProgressPercent}% ของงานทั้งหมด`,
            },
            { label: 'ปิดงานสำเร็จ', value: kpi.closed, sub: `อัตราปิดงาน ${kpi.closeRate}%` },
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
              {filterText}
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
            <div style={{ fontSize: 12, color: '#5b6f64', marginTop: 3 }}>จำนวนงานของแต่ละประเภท</div>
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
          {includedSections.map((stat) => (
            <PdfSectionCard
              key={stat.key}
              label="อัตราปิดงาน"
              title={stat.name}
              pct={`${stat.closedPercent}%`}
              meta={`ทั้งหมด ${stat.total} · ปิดแล้ว ${stat.closed} · คงค้าง ${stat.pending} · ยกเลิก ${stat.cancelled} · ${stat.closedPerManpower.toFixed(1)} งาน/คน`}
              tint={tintedBox(stat.key === 'asrs' ? 1 : 0)}
            />
          ))}
          {sectionKey === 'all' && (
            <PdfSectionCard
              label="อัตราปิดงานรวม"
              title="รวมทั้งแผนกเทคนิค"
              pct={`${kpi.closeRate}%`}
              meta={`ทั้งหมด ${kpi.total} · ปิดแล้ว ${kpi.closed} · คงค้าง ${kpi.pending} · ยกเลิก ${kpi.cancelled} · ${totalManpower} คน`}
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
        >
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#0b4d2c' }}>รายการใบแจ้งซ่อม</div>
            <div style={{ fontSize: 12.5, color: '#5b6f64', marginTop: 3, ...CLAMP_1 }}>
              แสดง {chunk.length} จาก {tickets.length} งาน · {filterText}
            </div>
          </div>

          {chunk.map((ticket) => (
            <PdfTicketCard
              key={ticket.id}
              ticket={ticket}
              color={categories.find((c) => c.name === ticket.category)?.color ?? '#7f9288'}
              thumbnails={thumbnails}
            />
          ))}
        </PdfPage>
      ))}
    </div>
  );
}
