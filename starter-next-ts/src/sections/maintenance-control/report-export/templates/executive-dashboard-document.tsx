import type { ExecutiveDashboard } from '../../types';

import { withCategoryColors } from '../report-format';
import { CLAMP_1, ExportLogo, EXPORT_FONT, ExportDonut, ExecutiveSummaryBar } from './parts';

// ----------------------------------------------------------------------

function pctText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const KPI_COLORS = ['#0b4d2c', '#0b4d2c', '#f5b400', '#0b4d2c', '#3b82f6', '#7c3aed'];

export function ExecutiveDashboardDocument({ data }: { data: ExecutiveDashboard }) {
  const { kpi, manpower, closedPerPerson, weekly, sections, summary } = data;
  const closedCategories = withCategoryColors(data.closedCategories);

  const kpis = [
    { label: 'งานที่ได้รับมอบหมาย', value: `${kpi.assigned}`, unit: 'งาน' },
    { label: 'ปิดงานแล้ว', value: `${kpi.closed}`, unit: 'งาน' },
    { label: 'งานคงค้าง', value: `${kpi.pending}`, unit: 'งาน' },
    { label: 'อัตราปิดงาน', value: pctText(kpi.closeRate), unit: '%' },
    { label: 'กำลังพล', value: `${manpower}`, unit: 'คน' },
    { label: 'งานปิดต่อคน', value: closedPerPerson.toFixed(1), unit: 'งาน' },
  ];

  const rawMax = Math.max(...weekly.map((w) => Math.max(w.received, w.closed)), 1);
  const step = Math.max(1, Math.ceil(rawMax / 4));
  const maxScale = step * 4;
  const yTicks = [maxScale, step * 3, step * 2, step, 0];

  const perfCards: { label: string; value: string; color: string }[] = [];
  sections.forEach((section, idx) => {
    const color = section.key === 'maint' ? (idx === 0 ? '#0b4d2c' : '#1d9a4b') : '#7c3aed';
    perfCards.push({
      label: `งานรับต่อคน · ${section.shortName}`,
      value: section.receivedPerManpower.toFixed(1),
      color,
    });
    perfCards.push({
      label: `งานปิดต่อคน · ${section.shortName}`,
      value: section.closedPerManpower.toFixed(1),
      color: section.key === 'maint' ? '#0b4d2c' : '#5b36a8',
    });
  });
  perfCards.push({ label: 'กำลังพลรวม', value: `${manpower}`, color: '#0b4d2c' });

  return (
    <div
      style={{
        width: 1920,
        height: 1080,
        boxSizing: 'border-box',
        padding: '26px 44px 24px',
        background: '#ffffff',
        fontFamily: EXPORT_FONT,
        color: '#103324',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        <div style={{ width: 270 }}>
          <ExportLogo height={84} />
        </div>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: 38, fontWeight: 800, color: '#0b3d22', lineHeight: 1.15 }}>
            สรุปประสิทธิภาพการปฏิบัติงาน {data.sectionLabel}
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#3f5b4b', marginTop: 5 }}>
            ศูนย์กระจายสินค้าวังน้อย | {data.monthLabel}
          </div>
          <div style={{ height: 3, background: '#f5bf1a', width: 1280, margin: '9px auto 0' }} />
        </div>
        <div style={{ width: 270 }} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 14, flexShrink: 0 }}>
        {kpis.map((item, idx) => (
          <div
            key={item.label}
            style={{
              background: '#ffffff',
              border: '1px solid #cfe0d5',
              borderRadius: 10,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 99,
                background: KPI_COLORS[idx],
                color: '#ffffff',
                fontSize: 21,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {idx + 1}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#173a28', ...CLAMP_1 }}>{item.label}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 2 }}>
                <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.05, color: '#0b4d2c' }}>{item.value}</div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#5b6f64' }}>{item.unit}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.12fr 0.88fr', gap: 16, flex: 1, minHeight: 0 }}>
        <div
          style={{
            background: '#ffffff',
            border: '2px solid #0b4d2c',
            borderRadius: 8,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
        >
          <div
            style={{
              background: '#0b4d2c',
              color: '#ffffff',
              height: 40,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 18px',
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 800 }}>กราฟเปรียบเทียบงาน รายเดือน</div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                fontSize: 13.5,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 12, height: 12, background: '#0b4d2c' }} />
                งานรับเข้า
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 12, height: 12, background: '#f5b400' }} />
                ปิดงาน
              </div>
            </div>
          </div>
          <div style={{ flex: 1, padding: '18px 26px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 0 }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <div
                style={{
                  width: 34,
                  height: 250,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#5b6f64',
                }}
              >
                {yTicks.map((tick) => (
                  <span key={tick}>{tick}</span>
                ))}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ position: 'relative', height: 250 }}>
                  {[0, 1, 2, 3].map((line) => (
                    <div
                      key={line}
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: `${line * 25}%`,
                        borderTop: '1px solid #dce7e0',
                      }}
                    />
                  ))}
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      borderTop: '1.5px solid #cfe0d5',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'space-around',
                      padding: '0 10px',
                    }}
                  >
                    {weekly.map((week) => (
                      <div
                        key={week.label}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'center',
                          gap: 8,
                          height: '100%',
                          width: 110,
                        }}
                      >
                        <div
                          style={{
                            width: 38,
                            height: `${(week.received / maxScale) * 100}%`,
                            background: '#0b4d2c',
                            borderRadius: '3px 3px 0 0',
                          }}
                        />
                        <div
                          style={{
                            width: 38,
                            height: `${(week.closed / maxScale) * 100}%`,
                            background: '#f5b400',
                            borderRadius: '3px 3px 0 0',
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-around', padding: '7px 10px 0' }}>
                  {weekly.map((week) => (
                    <div key={week.label} style={{ width: 110, textAlign: 'center', fontSize: 13.5, fontWeight: 600, color: '#3f5b4b' }}>
                      {week.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            border: '2px solid #0b4d2c',
            borderRadius: 8,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
        >
          <div
            style={{
              background: '#0b4d2c',
              color: '#ffffff',
              height: 40,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              padding: '0 18px',
              fontSize: 18,
              fontWeight: 800,
            }}
          >
            สัดส่วนงานที่ปิดแล้ว
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 32, padding: '14px 26px', minHeight: 0 }}>
            <ExportDonut
              size={250}
              thickness={48}
              trackColor="#e8efea"
              textColor="#0b3d22"
              subTextColor="#3f5b4b"
              centerLabel={`${kpi.closed}`}
              centerSublabel="งาน"
              segments={closedCategories.map((c) => ({ value: c.count, color: c.color, label: c.name }))}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13, minWidth: 250, maxWidth: 360 }}>
              {closedCategories.length === 0 && (
                <div style={{ fontSize: 15, fontWeight: 600, color: '#5b6f64' }}>ยังไม่มีงานที่ปิดในเดือนนี้</div>
              )}
              {closedCategories.map((c) => (
                <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <div style={{ width: 14, height: 14, borderRadius: 99, background: c.color, flexShrink: 0 }} />
                  <div style={{ flex: 1, fontSize: 14.5, fontWeight: 600, ...CLAMP_1 }}>{c.name}</div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, whiteSpace: 'nowrap' }}>
                    {c.count} ({pctText(c.percent)}%)
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          background: '#ffffff',
          border: '1.5px solid #cfe0d5',
          borderRadius: 6,
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            background: '#0b4d2c',
            color: '#ffffff',
            height: 36,
            display: 'flex',
            alignItems: 'center',
            padding: '0 16px',
            fontSize: 17,
            fontWeight: 800,
          }}
        >
          วิเคราะห์ประสิทธิภาพกำลังพล
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.max(perfCards.length, 1)}, minmax(0, 1fr))`,
            gap: 14,
            padding: '12px 16px',
          }}
        >
          {perfCards.map((card) => (
            <div
              key={card.label}
              style={{
                background: '#f7faf8',
                border: '1px solid #e2ece6',
                borderRadius: 10,
                padding: '12px 18px',
              }}
            >
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#3a6b4d', ...CLAMP_1 }}>{card.label}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4 }}>
                <div style={{ fontSize: 30, fontWeight: 800, color: card.color, lineHeight: 1.1 }}>{card.value}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#5b6f64' }}>
                  {card.label === 'กำลังพลรวม' ? 'คน' : 'งาน/คน'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ flexShrink: 0 }}>
        <ExecutiveSummaryBar text={summary} />
      </div>
    </div>
  );
}
