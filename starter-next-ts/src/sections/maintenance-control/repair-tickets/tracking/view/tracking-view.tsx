import type { StatusGroup } from '../../shared/utils';
import type { RepairTicket } from '../../../mock-data';
import type { IconifyProps } from 'src/components/iconify';

import { useState } from 'react';

import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

import { Iconify } from 'src/components/iconify';

import { TICKET_STATUS_META } from '../../../theme';
import { TrackingKpis } from './components/tracking-kpis';
import { StatusFilter } from './components/status-filter';
import { McSectionCard } from '../../../components/mc-ui';
import { useIsMobile } from '../../../mobile/use-is-mobile';
import { McTicketTable } from '../../../components/ticket-table';
import { TicketToolbar } from '../../shared/components/ticket-toolbar';
import { useMcCurrentUser } from '../../../context/current-user-context';
import {
  mcUserRoleLabel,
  canHandleTickets,
  canAssignTickets,
} from '../../../permissions';
import {
  s,
  MobileFlag,
  MobileSheet,
  MobilePageHead,
  MobileStatusPill,
} from '../../../mobile/mobile-ui';
import {
  isOpen,
  inGroup,
  EMPTY_FILTERS,
  STATUS_GROUPS,
  filterTickets,
  hasCancelRequestBy,
} from '../../shared/utils';

// ----------------------------------------------------------------------

type Scope = 'all' | 'repairing' | 'reported' | 'cancelRequests';

// Jobs a technician has accepted and not finished; the other statuses can never match.
const REPAIRING_GROUPS = STATUS_GROUPS.filter(
  (g) => !['waiting', 'closed', 'cancelled'].includes(g.key)
);

type Props = {
  tickets: RepairTicket[];
  status: StatusGroup | 'all';
  onStatusChange: (status: StatusGroup | 'all') => void;
  onSelect: (ticket: RepairTicket) => void;
};

export function TrackingView({ tickets, status, onStatusChange, onSelect }: Props) {
  const user = useMcCurrentUser();
  const userId = user && String(user.id);
  const isMobile = useIsMobile();
  const canHandle = canHandleTickets(user);
  const canAssign = canAssignTickets(user);
  const [scope, setScope] = useState<Scope>('all');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const groups = scope === 'repairing' ? REPAIRING_GROUPS : STATUS_GROUPS;
  // A status picked earlier may have no button here; show everything instead of an empty table.
  const shownStatus = groups.some((g) => g.key === status) ? status : 'all';

  const scoped = tickets.filter((t) => {
    if (scope === 'repairing') {
      return userId && t.technicianId === userId && groups.some((g) => inGroup(t, g.key));
    }
    if (scope === 'reported') return userId && t.reporterId === userId;
    if (scope === 'cancelRequests') return hasCancelRequestBy(t, userId);
    return true;
  });
  const searched = filterTickets(scoped, filters);

  if (isMobile) {
    const counts = Object.fromEntries(
      STATUS_GROUPS.map((g) => [g.key, searched.filter((t) => inGroup(t, g.key)).length])
    ) as Record<StatusGroup, number>;
    const visible = searched.filter((t) => inGroup(t, shownStatus));
    const openTickets = tickets.filter(isOpen);
    const myQueue = openTickets.filter((t) => userId && t.technicianId === userId).length;
    const myOpenCount = openTickets.filter((t) => userId && t.reporterId === userId).length;
    const hasAdvancedFilter = filters.section !== 'all' || filters.category !== 'all';
    const sections = [...new Set(tickets.map((t) => t.section))].sort();
    const categories = [...new Set(tickets.map((t) => t.category))].sort();

    const kpis: {
      label: string;
      value: number;
      sub: string;
      icon: IconifyProps['icon'];
      highlight: boolean;
    }[] = [
      {
        label: 'คิวงานคงเหลือทั้งหมด',
        value: openTickets.length,
        sub: 'งาน',
        icon: 'solar:bill-list-bold-duotone',
        highlight: false,
      },
      {
        label: 'คิวงานของคุณ',
        value: myQueue,
        sub: myQueue ? 'งานในมือคุณ' : 'ปิดครบแล้ว',
        icon: 'solar:clock-circle-bold',
        highlight: true,
      },
      {
        label: 'ใบแจ้งของคุณที่ยังเปิด',
        value: myOpenCount,
        sub: 'งาน',
        icon: 'solar:check-circle-bold',
        highlight: false,
      },
    ];

    return (
      <div className={s.root}>
        <MobilePageHead
          title="ติดตามใบแจ้งซ่อม"
          subtitle="แจ้ง ติดตาม และรับงานซ่อมแบบ Real-time"
          flags={
            <>
              <MobileFlag tone="green">
                <span className={s.liveDot} />
                อัปเดตทุก 15 วินาที
              </MobileFlag>
              <MobileFlag tone="yellow">{mcUserRoleLabel(user)}</MobileFlag>
            </>
          }
        />

        <div className={s.kpiRow}>
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className={`${s.kpiCard} ${kpi.highlight ? s.kpiHighlight : ''}`}
            >
              <div className={s.kpiHead}>
                <span className={s.kpiIc}>
                  <Iconify icon={kpi.icon} width={13} />
                </span>
                <div className={s.kpiLabel}>{kpi.label}</div>
              </div>
              <div className={`${s.kpiNum} ${typeof kpi.value === 'string' ? s.kpiNumSmall : ''}`}>
                {kpi.value}
              </div>
              <div className={s.kpiSub}>{kpi.sub}</div>
            </div>
          ))}
        </div>

        <div className={`${s.seg} ${s.segWrap} ${s.mb12}`} role="group" aria-label="เลือกขอบเขตใบงาน">
          {(
            [
              { key: 'all' as const, label: 'ใบงานทั้งหมด' },
              { key: 'repairing' as const, label: 'งานซ่อมของฉัน' },
              { key: 'reported' as const, label: 'ใบแจ้งของฉัน' },
              { key: 'cancelRequests' as const, label: 'คำขอยกเลิกใบงานของฉัน' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              className={`${s.segBtn} ${scope === item.key ? s.segActive : ''}`}
              aria-pressed={scope === item.key}
              onClick={() => setScope(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className={s.chips} role="group" aria-label="กรองตามสถานะ">
          <button
            type="button"
            className={`${s.chip} ${s.chipAll} ${shownStatus === 'all' ? s.chipActive : ''}`}
            aria-pressed={shownStatus === 'all'}
            onClick={() => onStatusChange('all')}
          >
            ทุกสถานะ <b>{searched.length}</b>
          </button>
          {groups.map((group) => {
            const meta = TICKET_STATUS_META[group.key];
            return (
              <button
                key={group.key}
                type="button"
                className={`${s.chip} ${shownStatus === group.key ? s.chipActive : ''}`}
                style={{ background: meta.bgColor, color: meta.textColor }}
                aria-pressed={shownStatus === group.key}
                onClick={() => onStatusChange(group.key)}
              >
                {group.label} <b>{counts[group.key]}</b>
              </button>
            );
          })}
        </div>

        <div className={`${s.inputRow} ${s.mb10}`}>
          <div className={s.searchWrap}>
            <Iconify icon="eva:search-fill" width={17} />
            <input
              className={s.input}
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="ค้นหาเลขใบงาน ปัญหา หรือผู้แจ้ง"
              aria-label="ค้นหาใบแจ้งซ่อม"
            />
          </div>
          <button
            type="button"
            className={s.searchBtn}
            onClick={() => setFilterOpen(true)}
            aria-label="ตัวกรองขั้นสูง"
          >
            <Iconify icon="ic:round-filter-list" width={19} />
            {hasAdvancedFilter && <span className={s.dotBadge} />}
          </button>
        </div>

        {hasAdvancedFilter && (
          <div className={`${s.activeFilters} ${s.mb12}`}>
            <span className={`${s.tiny} ${s.muted}`}>ตัวกรอง:</span>
            {filters.section !== 'all' && (
              <span className={s.filterChip}>{filters.section}</span>
            )}
            {filters.category !== 'all' && (
              <span className={s.filterChip}>{filters.category}</span>
            )}
            <button
              type="button"
              className={s.filterClear}
              onClick={() => setFilters((prev) => ({ ...prev, section: 'all', category: 'all' }))}
            >
              ล้าง
            </button>
          </div>
        )}

        <div className={s.ticketList}>
          {visible.length === 0 ? (
            <div className={s.emptyBox}>
              <div className={s.emptyIc}>
                <Iconify icon="eva:search-fill" width={22} />
              </div>
              <b>ไม่พบใบแจ้งซ่อมตามเงื่อนไข</b>
              ลองเปลี่ยนคำค้นหา สถานะ หรือตัวกรอง
            </div>
          ) : (
            visible.map((ticket) => {
              const group = STATUS_GROUPS.find((g) => inGroup(ticket, g.key)) ?? STATUS_GROUPS[0];
              const open = isOpen(ticket);
              const carried = Boolean(ticket.carriedOver) && open;
              const canAct = open && (canHandle || canAssign);
              const actionLabel = canHandle
                ? ticket.status === 'waiting'
                  ? 'รับงาน'
                  : 'อัปเดตงาน'
                : canAct
                  ? 'มอบหมาย'
                  : 'ดูสถานะ';
              return (
                <article
                  key={ticket.id}
                  className={`${s.ticketCard} ${carried ? s.ticketCardOverdue : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`เปิดใบงาน ${ticket.id}`}
                  onClick={() => onSelect(ticket)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(ticket);
                    }
                  }}
                >
                  {carried && (
                    <div className={s.overdueStrip}>
                      <Iconify icon="solar:danger-triangle-bold" width={13} />
                      งานค้างยกมาจากเดือนก่อน
                    </div>
                  )}
                  <div className={s.tcTop}>
                    <span className={s.tcId}>{ticket.id}</span>
                    <MobileStatusPill status={group.key} label={group.label} />
                  </div>
                  <h3 className={s.tcIssue}>{ticket.issue}</h3>
                  <div className={s.tcTags}>
                    <span className={s.tag}>&#123; {ticket.category} &#125;</span>
                    <span className={s.tcSection}>{ticket.section}</span>
                  </div>
                  <div className={s.tcGrid}>
                    <div className={s.tcMeta}>
                      <span>สถานที่</span>
                      <b>{ticket.location || '-'}</b>
                    </div>
                    <div className={s.tcMeta}>
                      <span>ผู้แจ้ง</span>
                      <b>{ticket.reporterName}</b>
                    </div>
                    <div className={s.tcMeta}>
                      <span>ระยะเวลา</span>
                      <b>{ticket.durationText}</b>
                    </div>
                    <div className={s.tcMeta}>
                      <span>คิวปัจจุบัน</span>
                      <b>{ticket.queueNo ? `คิว ${ticket.queueNo}` : 'ปิดคิวแล้ว'}</b>
                    </div>
                  </div>
                  <div className={s.tcFoot}>
                    <span className={s.tcCreated}>
                      <Iconify icon="solar:calendar-date-bold" width={13} />
                      {ticket.createdShort}
                    </span>
                    <button
                      type="button"
                      className={`${s.btn} ${s.btnSm} ${canAct ? s.btnYellowSoft : s.btnOutline}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(ticket);
                      }}
                    >
                      {actionLabel}
                      <Iconify icon="eva:arrow-ios-forward-fill" width={15} />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <MobileSheet
          open={filterOpen}
          title="ตัวกรองใบแจ้งซ่อม"
          subtitle={`พบ ${searched.length} ใบงานตามเงื่อนไขปัจจุบัน`}
          onClose={() => setFilterOpen(false)}
          footer={
            <>
              <button
                type="button"
                className={`${s.btn} ${s.btnOutline}`}
                onClick={() =>
                  setFilters((prev) => ({ ...prev, section: 'all', category: 'all' }))
                }
              >
                ล้างตัวกรอง
              </button>
              <button
                type="button"
                className={`${s.btn} ${s.btnDark}`}
                onClick={() => setFilterOpen(false)}
              >
                ใช้ตัวกรอง
              </button>
            </>
          }
        >
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="mc-mobile-filter-section">
              ส่วนงาน
            </label>
            <select
              id="mc-mobile-filter-section"
              className={s.select}
              value={filters.section}
              onChange={(e) => setFilters((prev) => ({ ...prev, section: e.target.value }))}
            >
              <option value="all">ทุกส่วนงาน</option>
              {sections.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="mc-mobile-filter-category">
              ประเภทงาน
            </label>
            <select
              id="mc-mobile-filter-category"
              className={s.select}
              value={filters.category}
              onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
            >
              <option value="all">ทุกประเภทงาน</option>
              {categories.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
        </MobileSheet>
      </div>
    );
  }

  return (
    <>
      <TrackingKpis tickets={tickets} />

      <McSectionCard>
        <Stack spacing={1.5} alignItems="flex-start" sx={{ p: { xs: 2, md: 2.25 }, pb: 0 }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            aria-label="เลือกใบงาน"
            value={scope}
            onChange={(_, next: Scope | null) => next && setScope(next)}
          >
            <ToggleButton value="all">ใบงานทั้งหมด</ToggleButton>
            <ToggleButton value="repairing">งานซ่อมของฉัน</ToggleButton>
            <ToggleButton value="reported">ใบแจ้งของฉัน</ToggleButton>
            <ToggleButton value="cancelRequests">คำขอยกเลิกใบงานของฉัน</ToggleButton>
          </ToggleButtonGroup>
          <StatusFilter
            tickets={searched}
            groups={groups}
            value={shownStatus}
            onChange={onStatusChange}
          />
        </Stack>

        <TicketToolbar tickets={tickets} filters={filters} onChange={setFilters} />

        <McTicketTable
          tickets={searched.filter((t) => inGroup(t, shownStatus))}
          onAction={onSelect}
        />
      </McSectionCard>
    </>
  );
}
