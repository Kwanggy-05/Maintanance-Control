import type { StatusGroup } from '../../shared/utils';
import type { RepairTicket } from '../../../mock-data';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS } from '../../../theme';
import { SlaCard } from './components/sla-card';
import { StatusSummary } from './components/status-summary';
import { useIsMobile } from '../../../mobile/use-is-mobile';
import { McDonutChart } from '../../../components/mc-charts';
import { DecisionCenter } from './components/decision-center';
import { s, MobileFlag, MobilePageHead } from '../../../mobile/mobile-ui';
import { isOpen, isOverdue, countByGroup, STATUS_GROUPS } from '../../shared/utils';

// ----------------------------------------------------------------------

const SEGMENT_COLORS: Record<StatusGroup, string> = {
  waiting: '#fbbf24',
  repairing: '#60a5fa',
  waiting_parts: '#fb923c',
  waiting_inspect: '#2dd4bf',
  pending_cancel: '#f87171',
  closed: '#4ade80',
  cancelled: '#94a3b8',
};

type Props = {
  tickets: RepairTicket[];
  lowStockCount: number;
  dbConnected: boolean;
  onStatusClick: (status: StatusGroup | 'all') => void;
  onSelect: (ticket: RepairTicket) => void;
};

function MobileSlaCard({ tickets }: { tickets: RepairTicket[] }) {
  const closedTickets = tickets.filter((t) => t.status === 'closed');
  const avgClosedHours = closedTickets.length
    ? closedTickets.reduce((sum, t) => sum + t.durationHours, 0) / closedTickets.length
    : 0;
  const slaPct = closedTickets.length
    ? Math.round(
        (closedTickets.filter((t) => t.durationHours <= 24).length / closedTickets.length) * 100
      )
    : 0;
  const overSlaCount = tickets.filter(isOverdue).length;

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
          trackColor="#e5ebe7"
          textColor={MC_COLORS.greenDark}
          subTextColor={MC_COLORS.textSecondary}
          centerLabel={`${slaPct}%`}
          centerSublabel="ปิดภายใน 1 วัน"
          segments={[
            { value: slaPct, color: MC_COLORS.greenDark },
            { value: Math.max(0, 100 - slaPct), color: '#e5ebe7' },
          ]}
        />
        <div className={s.slaStats}>
          <div>
            <span>งานปิดแล้ว</span>
            <b>{closedTickets.length} งาน</b>
          </div>
          <div>
            <span>เวลาเฉลี่ยงานปิด</span>
            <b>{avgClosedHours.toFixed(1)} ชม.</b>
          </div>
          <div>
            <span>เกิน 48 ชม.</span>
            <b>{overSlaCount} งาน</b>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OverviewView({
  tickets,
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
                color: SEGMENT_COLORS[g.key],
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
                  <i style={{ background: SEGMENT_COLORS[row.key] }} />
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
        <MobileSlaCard tickets={tickets} />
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
      <SlaCard tickets={tickets} />
    </>
  );
}
