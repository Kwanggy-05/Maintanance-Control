'use client';

import type { RepairTicket } from '../mock-data';
import type { StatusFilterValue } from './shared/utils';
import type { SlaSummary, OverviewReport } from '../types';

import { useRef, useState, useEffect, useCallback } from 'react';

import { paths } from 'src/routes/paths';
import { useRouter, useSearchParams } from 'src/routes/hooks';

import { apiFetch } from 'src/lib/api-client';

import { reportPath } from '../report-path';
import { parseStatusGroup } from './shared/utils';
import { McPageShell } from '../components/mc-shell';
import { useIsMobile } from '../mobile/use-is-mobile';
import { OverviewView } from './overview/view/overview-view';
import { TrackingView } from './tracking/view/tracking-view';
import { TicketDetailModal } from '../components/ticket-detail-modal';

// ----------------------------------------------------------------------

const REFRESH_INTERVAL_MS = 15_000;

type Tab = 'tracking' | 'overview';

type Props = {
  tab: Tab;
  initialTickets: RepairTicket[];
  /** Needed by the overview only. */
  initialSla?: SlaSummary;
  lowStockCount?: number;
  dbConnected?: boolean;
};

export function RepairTicketsView({
  tab,
  initialTickets,
  initialSla,
  lowStockCount = 0,
  dbConnected = false,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();
  const [tickets, setTickets] = useState(initialTickets);
  const [sla, setSla] = useState(initialSla);
  const latestLoadRef = useRef(0);
  const [selected, setSelected] = useState<RepairTicket | null>(null);
  const openedTicketRef = useRef<string | null>(null);

  const status = parseStatusGroup(searchParams.get('status'));
  const ticketId = searchParams.get('ticket');

  useEffect(() => {
    setTickets(initialTickets);
    setSla(initialSla);
  }, [initialTickets, initialSla]);

  // Keep an open ticket in step with polled/refreshed data, so the duration steps stay current.
  useEffect(() => {
    setSelected((current) => {
      if (!current) return current;
      const fresh = tickets.find((item) => item.id === current.id);
      return fresh && fresh !== current ? fresh : current;
    });
  }, [tickets]);

  useEffect(() => {
    if (!ticketId) {
      openedTicketRef.current = null;
      return;
    }
    if (openedTicketRef.current === ticketId) return;
    const match = tickets.find((t) => String(t.id) === ticketId);
    if (match) {
      openedTicketRef.current = ticketId;
      setSelected(match);
    }
  }, [ticketId, tickets]);

  // Not router.refresh(): if the backend is down it would replace the page, and an open form, with an error.
  const loadLatest = useCallback(async () => {
    latestLoadRef.current += 1;
    const load = latestLoadRef.current;
    try {
      const latest =
        tab === 'overview'
          ? await apiFetch<OverviewReport>(reportPath('overview'))
          : { tickets: await apiFetch<RepairTicket[]>('/api/tickets'), sla: undefined };
      // An answer that was overtaken by a newer request would bring back old data.
      if (load !== latestLoadRef.current) return;
      setTickets(latest.tickets);
      setSla(latest.sla);
    } catch {
      // Keep the current list; the next round tries again.
    }
  }, [tab]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') void loadLatest();
    }, REFRESH_INTERVAL_MS);
    return () => {
      latestLoadRef.current += 1;
      clearInterval(timer);
    };
  }, [loadLatest]);

  // The URL holds the status, so links, refresh and the Back button work.
  const openTracking = (nextStatus: StatusFilterValue = 'all') => {
    const params = new URLSearchParams();
    if (nextStatus !== 'all') params.set('status', nextStatus);
    const query = params.toString();
    if (tab === 'tracking') {
      window.history.pushState(null, '', query ? `?${query}` : window.location.pathname);
      return;
    }
    router.push(`${paths.dashboard.maintenanceControl.tracking}${query ? `?${query}` : ''}`);
  };

  const handleTicketUpdated = (updated: RepairTicket) => {
    setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setSelected(updated);
    // The SLA figures and overdue marks come from the backend, so ask again right away.
    void loadLatest();
  };

  const handleCloseTicket = () => {
    setSelected(null);
    if (!ticketId) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete('ticket');
    const query = params.toString();
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  };

  return (
    <McPageShell
      hideHeader={isMobile}
      title={tab === 'overview' ? 'ภาพรวมงานซ่อม' : 'ติดตามใบแจ้งซ่อม'}
      subtitle={
        tab === 'overview'
          ? 'ภาพรวมสถานะงานซ่อม SLA และสิ่งที่ต้องตัดสินใจ'
          : 'แจ้ง ติดตาม และรับงานซ่อมแบบ Real-time'
      }
    >
      {tab === 'tracking' && (
        <TrackingView
          tickets={tickets}
          status={status}
          onStatusChange={(next) => openTracking(next)}
          onSelect={setSelected}
        />
      )}
      {tab === 'overview' && sla && (
        <OverviewView
          tickets={tickets}
          sla={sla}
          lowStockCount={lowStockCount}
          dbConnected={dbConnected}
          onStatusClick={(next) => openTracking(next)}
          onSelect={setSelected}
        />
      )}

      <TicketDetailModal
        ticket={selected}
        onClose={handleCloseTicket}
        onUpdated={handleTicketUpdated}
      />
    </McPageShell>
  );
}
