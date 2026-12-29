'use client';

import type { RealtimeReportProps } from './realtime-report/use-realtime-report';

import { McToast } from './components/mc-toast';
import { useIsMobile } from './mobile/use-is-mobile';
import { useRealtimeReport } from './realtime-report/use-realtime-report';
import { MobileRealtimeReport } from './realtime-report/mobile-realtime-report';
import { DesktopRealtimeReport } from './realtime-report/desktop-realtime-report';

// ----------------------------------------------------------------------

export function RealtimeReportView(props: RealtimeReportProps) {
  const report = useRealtimeReport(props);
  const Layout = useIsMobile() ? MobileRealtimeReport : DesktopRealtimeReport;
  return (
    <>
      <Layout report={report} />
      <McToast message={report.toast} onClose={() => report.setToast(null)} />
    </>
  );
}
