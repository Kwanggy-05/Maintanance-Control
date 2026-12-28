import type { TicketDurationStep, TicketDurationStepKey } from './mock-data';

// ----------------------------------------------------------------------

export const DURATION_STEP_LABELS: Record<TicketDurationStepKey, string> = {
  waiting: 'รอรับงาน',
  working: 'ดำเนินการซ่อม',
  inspecting: 'รอตรวจรับ',
  closed: 'ปิดงาน',
};

/** Thai duration label from seconds, counting only hours and minutes, e.g. "2 ชม. 15 น." or "45 น." */
export function formatDurationSeconds(totalSeconds: number): string {
  const totalMinutes = Math.floor(Math.max(0, totalSeconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return minutes > 0 ? `${hours} ชม. ${minutes} น.` : `${hours} ชม.`;
  return `${minutes} น.`;
}

/** Value shown inside one step tile: duration, "ทันที" for closing, "—" when not reached. */
export function durationStepValue(step: Pick<TicketDurationStep, 'key' | 'seconds' | 'state'>) {
  if (step.key === 'closed') return step.state === 'done' ? 'ทันที' : '—';
  if (step.state === 'pending') return '—';
  return formatDurationSeconds(step.seconds);
}
