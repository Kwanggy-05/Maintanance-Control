import type { SlaSummary } from '../../../types';
import type { StatusGroup } from '../../shared/utils';
import type { RepairTicket } from '../../../mock-data';

import { Iconify } from 'src/components/iconify';

import { SlaCard } from './components/sla-card';
import { StatusSummary } from './components/status-summary';
import { useIsMobile } from '../../../mobile/use-is-mobile';
import { McDonutChart } from '../../../components/mc-charts';
import { MC_COLORS, MC_SEGMENT_COLORS } from '../../../theme';
import { DecisionCenter } from './components/decision-center';
import { isOpen, countByGroup, STATUS_GROUPS } from '../../shared/utils';
import { s, MobileFlag, MobilePageHead } from '../../../mobile/mobile-ui';

// ----------------------------------------------------------------------

type Props = {
  tickets: RepairTicket[];
  sla: SlaSummary;
  lowStockCount: number;
  dbConnected: boolean;
  onStatusClick: (status: StatusGroup | 'all') => void;
  onSelect: (ticket: RepairTicket) => void;
};

function MobileSlaCard({ sla }: { sla: SlaSummary }) {
  return (
    <div className={`${s.card} ${s.cardPad} ${s.mb12}`}>
      <div className={`${s.rowBetween} ${s.rowTop} ${s.mb10}`}>
        <div>
          <h2 className={s.cardTitle}>SLA งานซ่อม</h2>
          <p className={s.sectionSub}>คำนวณจากใบงานในฐานข้อมูล</p>
        </div>
        <span className={`${s.pill} ${s.pillGreen}`}>
          <Iconify icon="solar:shield-check-bold" width={13} />
          SLA 1 วัน
        </span>
      </div>
      <div className={s.slaBody}>
        <McDonutChart
          size={108}
          thickness={14}
          trackColor={MC_COLORS.track}
          textColor={MC_COLORS.greenDark}
          subTextColor={MC_COLORS.textSecondary}
          centerLabel={`${sla.closedInSlaPercent}%`}
          centerSublabel="ปิดภายใน 1 วัน"
          segments={[
            { value: sla.closedInSlaPercent, color: MC_COLORS.greenDark },
            { value: Math.max(0, 100 - sla.closedInSlaPercent), color: MC_COLORS.track },
          ]}
        />
        <div className={s.slaStats}>
          <div>
            <span>งานปิดแล้ว</span>
            <b>{sla.closedCount} งาน</b>
          </div>
          <div>
            <span>เวลาเฉลี่ยงานปิด</span>
            <b>{sla.averageClosedHours.toFixed(1)} ชม.</b>
          </div>
          <div>
            <span>เกิน 48 ชม.</span>
            <b>{sla.overdueCount} งาน</b>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OverviewView({
  tickets,
  sla,
  lowStockCount,
  dbConnected,
  onStatusClick,
  onSelect,
}: Props) {
  const isMobile = useIsMobile();

  if (isMobile) {
    const counts = countByGroup(tickets);
    const inProgress = tickets.filter(isOpen).length - counts.waiting;
    const closedPct = ((counts.closed / (tickets.length || 1)) * 100).toFixed(1);
    const updatedAt = new Date().toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <div className={s.root}>
        <MobilePageHead
          title="ภาพรวมงานซ่อม"
          subtitle="สรุปสถานะงานซ่อม SLA และสิ่งที่ต้องตัดสินใจ"
          flags={
            <>
              <MobileFlag tone="green">
                <span className={s.liveDot} />
                อัปเดตล่าสุด {updatedAt}
              </MobileFlag>
              <MobileFlag>Global House · เทคนิค Support DC</MobileFlag>
            </>
          }
        />

        <section className={`${s.cardDark} ${s.ovHero}`} aria-label="สรุปสถานะใบงาน">
          <div className={s.ovHeroTop}>
            <div>
              <p className={`${s.eyebrow} ${s.eyebrowYellow}`}>
                GLOBAL HOUSE · TECHNICAL SUPPORT DC
              </p>
              <h2>สรุปสถานะใบงาน</h2>
              <button
                type="button"
                className={s.ovTotalPill}
                onClick={() => onStatusClick('all')}
              >
                <span>ใบงานทั้งหมด</span>
                <b>{tickets.length}</b>
                <Iconify icon="eva:arrow-ios-forward-fill" width={14} />
              </button>
            </div>
            <McDonutChart
              size={112}
              thickness={15}
              centerLabel={`${closedPct}%`}
              centerSublabel="ปิดงานแล้ว"
              segments={STATUS_GROUPS.map((g) => ({
                value: counts[g.key],
                color: MC_SEGMENT_COLORS[g.key],
                label: g.label,
              }))}
            />
          </div>

          <div className={s.ovThree}>
            <div>
              <span>รอช่างรับ</span>
              <b className={s.num}>{counts.waiting}</b>
            </div>
            <div>
              <span>กำลังดำเนินการ</span>
              <b className={s.num}>{inProgress}</b>
            </div>
            <div>
              <span>ปิดงานแล้ว</span>
              <b className={s.num}>{counts.closed}</b>
            </div>
          </div>

          <div className={s.ovStatusList}>
            {STATUS_GROUPS.map((row) => (
              <button
                key={row.key}
                type="button"
                className={s.ovStatusRow}
                onClick={() => onStatusClick(row.key)}
              >
                <span className={s.ovStatusName}>
                  <i style={{ background: MC_SEGMENT_COLORS[row.key] }} />
                  {row.label}
                </span>
                <b className={s.num}>{counts[row.key]}</b>
                <span className={s.ovStatusPct}>
                  {((counts[row.key] / (tickets.length || 1)) * 100).toFixed(1)}%
                </span>
                <Iconify icon="eva:arrow-ios-forward-fill" width={14} />
              </button>
            ))}
          </div>
        </section>

        <DecisionCenter
          tickets={tickets}
          lowStockCount={lowStockCount}
          dbConnected={dbConnected}
          onSelect={onSelect}
        />
        <MobileSlaCard sla={sla} />
      </div>
    );
  }

  return (
    <>
      <StatusSummary tickets={tickets} onStatusClick={onStatusClick} />
      <DecisionCenter
        tickets={tickets}
        lowStockCount={lowStockCount}
        dbConnected={dbConnected}
        onSelect={onSelect}
      />
      <SlaCard sla={sla} />
    </>
  );
}
