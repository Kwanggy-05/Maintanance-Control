import type { MonthlySummary } from '../../types';

import { withCategoryColors } from '../report-format';
import { CLAMP_1, ExportLogo, EXPORT_FONT, ExportDonut, ExecutiveSummaryBar } from './parts';

// ----------------------------------------------------------------------

function pctText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function KpiIcon({ kind }: { kind: 'total' | 'done' | 'pending' | 'rate' }) {
  if (kind === 'done') {
    return (
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2.6}>
        <polyline points="4 12.5 10 18 20 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'pending') {
    return (
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2.2}>
        <path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'rate') {
    return (
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2.4}>
        <path d="M5 19 19 5M11 5h8v8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2.2}>
      <rect x="4" y="3.5" width="16" height="17" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" strokeLinecap="round" />
    </svg>
  );
}

export function MonthlySummaryDocument({ data }: { data: MonthlySummary }) {
  const { kpi, insights, unrepairable, pending, pendingTotal, summary } = data;
  const closedCategories = withCategoryColors(data.closedCategories);

  return (
    <div
      style={{
        width: 1920,
        height: 1080,
        boxSizing: 'border-box',
        padding: '26px 44px 24px',
        background: '#f4f8f5',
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
            สรุปการปฏิบัติงาน {data.sectionLabel}
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#3f5b4b', marginTop: 5 }}>
            ศูนย์กระจายสินค้าวังน้อย | ประจำเดือน {data.monthLabel}
          </div>
          <div style={{ height: 3, background: '#f5bf1a', width: 1280, margin: '9px auto 0' }} />
        </div>
        <div style={{ width: 270 }} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 16, flexShrink: 0 }}>
        {[
          { label: 'งานแจ้งซ่อมทั้งหมด', value: `${kpi.total}`, unit: 'งาน', kind: 'total' as const, circle: '#0b4d2c', color: '#103324' },
          { label: 'ดำเนินการแล้วเสร็จ', value: `${kpi.closed}`, unit: 'งาน', kind: 'done' as const, circle: '#35a34f', color: '#1d9a4b' },
          { label: 'งานคงค้าง', value: `${kpi.pending}`, unit: 'งาน', kind: 'pending' as const, circle: '#f5a623', color: '#f0a01e' },
          { label: 'อัตราปิดงาน', value: pctText(kpi.completionRate), unit: '%', kind: 'rate' as const, circle: '#0b4d2c', color: '#103324' },
        ].map((item) => (
          <div
            key={item.label}
            style={{
              background: '#ffffff',
              border: '1px solid #cfe0d5',
              borderRadius: 12,
              padding: '14px 22px',
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              boxShadow: '0 2px 6px rgba(10,48,28,0.05)',
            }}
          >
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 99,
                background: item.circle,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <KpiIcon kind={item.kind} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#173a28', marginBottom: 2 }}>{item.label}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.05, color: item.color }}>{item.value}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#5b6f64' }}>{item.unit}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.08fr 0.92fr',
          gap: 16,
          flex: 1,
          minHeight: 0,
        }}
      >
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
            สัดส่วนงานที่ดำเนินการแล้ว
          </div>
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 42,
              padding: '12px 26px',
              minHeight: 0,
            }}
          >
            <ExportDonut
              size={300}
              thickness={56}
              trackColor="#e8efea"
              textColor="#0b3d22"
              subTextColor="#3f5b4b"
              centerLabel={`${kpi.closed}`}
              centerSublabel="งานแล้วเสร็จ"
              segments={closedCategories.map((c) => ({ value: c.count, color: c.color, label: c.name }))}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 300, maxWidth: 420 }}>
              {closedCategories.length === 0 && (
                <div style={{ fontSize: 16, color: '#5b6f64', fontWeight: 600 }}>ยังไม่มีงานที่ปิดในเดือนนี้</div>
              )}
              {closedCategories.map((c) => (
                <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 18, height: 18, borderRadius: 99, background: c.color, flexShrink: 0 }} />
                  <div style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>{c.name}</div>
                  <div style={{ fontSize: 15.5, fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {c.count} งาน ({pctText(c.percent)}%)
                  </div>
                </div>
              ))}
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
            ประเด็นสำคัญของเดือน
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', padding: '4px 0' }}>
            {insights.map((text, idx) => (
              <div
                key={text}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  padding: '10px 20px',
                  borderBottom: idx < insights.length - 1 ? '1px solid #dfece4' : 'none',
                }}
              >
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 99,
                    background: '#0b5d33',
                    color: '#ffffff',
                    fontSize: 15,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </div>
                <div style={{ fontSize: 15.5, fontWeight: 600, lineHeight: 1.45, color: '#173a28' }}>{text}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '0.35fr 0.65fr', gap: 16, height: 200, flexShrink: 0 }}>
        <div
          style={{
            background: '#ffffff',
            border: '2px solid #ef6b6b',
            borderRadius: 8,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              background: '#e33b3b',
              color: '#ffffff',
              height: 34,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 17,
              fontWeight: 800,
            }}
          >
            งานที่ไม่สามารถซ่อมได้
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 24, padding: '10px 22px', minHeight: 0 }}>
            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <div style={{ fontSize: 42, fontWeight: 800, color: '#e33b3b', lineHeight: 1 }}>{unrepairable.length}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#173a28', marginTop: 2 }}>งาน</div>
            </div>
            {unrepairable.length === 0 ? (
              <div style={{ fontSize: 16, fontWeight: 700, color: '#4a5a50' }}>ไม่มีงานที่ระบุว่าไม่สามารถซ่อมได้</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                {unrepairable.slice(0, 3).map((t) => (
                  <div key={t.id} style={{ fontSize: 13.5, fontWeight: 600, ...CLAMP_1 }}>
                    {t.id} · {t.issue}
                  </div>
                ))}
                {unrepairable.length > 3 && (
                  <div style={{ fontSize: 12.5, color: '#7f9288' }}>และอีก {unrepairable.length - 3} งาน</div>
                )}
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            border: '2px solid #f1c232',
            borderRadius: 8,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              background: '#f7bf1a',
              color: '#3c2a00',
              height: 34,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 17,
              fontWeight: 800,
            }}
          >
            งานคงค้าง {pendingTotal} งาน
          </div>
          <div style={{ flex: 1, padding: '8px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, minHeight: 0 }}>
            {pending.length === 0 && (
              <div style={{ fontSize: 15, fontWeight: 600, color: '#5b6f64' }}>ไม่มีงานคงค้าง</div>
            )}
            {pending.map((t, idx) => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 19,
                    height: 19,
                    borderRadius: 99,
                    background: '#f7bf1a',
                    color: '#3c2a00',
                    fontSize: 12,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 600, flex: 1, ...CLAMP_1 }}>{t.issue}</div>
              </div>
            ))}
            {pendingTotal > pending.length && (
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#9c6e00', textAlign: 'right' }}>
                และอีก {pendingTotal - pending.length} งาน
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ flexShrink: 0 }}>
        <ExecutiveSummaryBar text={summary} />
      </div>
    </div>
  );
}
