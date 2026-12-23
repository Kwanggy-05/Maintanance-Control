import type { StatusGroup } from '../../shared/utils';
import type { RepairTicket } from '../../../mock-data';

import { SlaCard } from './components/sla-card';
import { StatusSummary } from './components/status-summary';
import { DecisionCenter } from './components/decision-center';

// ----------------------------------------------------------------------

type Props = {
  tickets: RepairTicket[];
  lowStockCount: number;
  dbConnected: boolean;
  onStatusClick: (status: StatusGroup) => void;
  onSelect: (ticket: RepairTicket) => void;
};

export function OverviewView({
  tickets,
  lowStockCount,
  dbConnected,
  onStatusClick,
  onSelect,
}: Props) {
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
