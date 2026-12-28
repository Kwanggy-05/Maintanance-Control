// ----------------------------------------------------------------------

type ReportName =
  | 'overview'
  | 'tv'
  | 'realtime'
  | 'jobs'
  | 'monthly-summary'
  | 'dashboard'
  | 'history';

/** The address of a report, for pages (api-server) and browser code (api-client) alike. */
export function reportPath(name: ReportName, filters: Record<string, string | number> = {}) {
  const query = new URLSearchParams(
    Object.entries(filters).map(([key, value]) => [key, String(value)])
  ).toString();
  return `/api/reports/${name}${query ? `?${query}` : ''}`;
}
