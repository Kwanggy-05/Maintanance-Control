'use client';

import type { RepairTicket } from '../mock-data';

import { useRef, useState, useEffect } from 'react';

import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';

import { useSearchParams } from 'src/routes/hooks';

import { apiFetch } from 'src/lib/api-client';

import { parseStatusGroup } from './shared/utils';
import { McPageShell } from '../components/mc-shell';
import { OverviewView } from './overview/view/overview-view';
import { TrackingView } from './tracking/view/tracking-view';
import { TicketDetailModal } from '../components/ticket-detail-modal';

// ----------------------------------------------------------------------

const REFRESH_INTERVAL_MS = 15_000;

const TABS = [
  { value: 'tracking', label: 'ติดตามใบแจ้งซ่อม' },
  { value: 'overview', label: 'ภาพรวมงานซ่อม' },
];

type Props = {
  initialTickets: RepairTicket[];
  lowStockCount: number;
  dbConnected: boolean;
};

export function RepairTicketsView({ initialTickets, lowStockCount, dbConnected }: Props) {
  const searchParams = useSearchParams();
  const [tickets, setTickets] = useState(initialTickets);
  const [selected, setSelected] = useState<RepairTicket | null>(null);
  const openedTicketRef = useRef<string | null>(null);

  const tab = TABS.find((t) => t.value === searchParams.get('tab'))?.value ?? 'tracking';
  const status = parseStatusGroup(searchParams.get('status'));
  const ticketId = searchParams.get('ticket');

  useEffect(() => {
    setTickets(initialTickets);
  }, [initialTickets]);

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
  useEffect(() => {
    let active = true;
    const timer = setInterval(async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const latest = await apiFetch<RepairTicket[]>('/api/tickets');
        if (active) setTickets(latest);
      } catch {
        // Keep the current list; the next round tries again.
      }
    }, REFRESH_INTERVAL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  // The URL holds the tab and status, so links, refresh and the Back button work.
  const goTo = (nextTab: string, nextStatus = 'all') => {
    const params = new URLSearchParams({ tab: nextTab });
    if (nextStatus !== 'all') params.set('status', nextStatus);
    window.history.pushState(null, '', `?${params}`);
  };

  const handleTicketUpdated = (updated: RepairTicket) => {
    setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setSelected(updated);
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
      title="ติดตามใบแจ้งซ่อม"
      subtitle="แจ้ง ติดตาม รับงาน และดูภาพรวมงานซ่อมในหน้าเดียว"
    >
      <Tabs
        value={tab}
        onChange={(_, next: string) => goTo(next)}
        variant="scrollable"
        allowScrollButtonsMobile
        aria-label="ติดตามใบแจ้งซ่อม"
        sx={{ mb: 2.5 }}
      >
        {TABS.map((t) => (
          <Tab
            key={t.value}
            id={`repair-tab-${t.value}`}
            aria-controls="repair-tab-panel"
            value={t.value}
            label={t.label}
          />
        ))}
      </Tabs>

      <div role="tabpanel" id="repair-tab-panel" aria-labelledby={`repair-tab-${tab}`}>
        {tab === 'tracking' && (
          <TrackingView
            tickets={tickets}
            status={status}
            onStatusChange={(next) => goTo('tracking', next)}
            onSelect={setSelected}
          />
        )}
        {tab === 'overview' && (
          <OverviewView
            tickets={tickets}
            lowStockCount={lowStockCount}
            dbConnected={dbConnected}
            onStatusClick={(next) => goTo('tracking', next)}
            onSelect={setSelected}
          />
        )}
      </div>

      <TicketDetailModal
        ticket={selected}
        onClose={handleCloseTicket}
        onUpdated={handleTicketUpdated}
      />
    </McPageShell>
  );
}
