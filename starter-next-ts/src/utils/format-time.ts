// ----------------------------------------------------------------------

/**
 * Shows an API/input date ('YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm[:ss]') in Buddhist Era.
 * Reads the text as-is (no time zone shift). Returns the input when it is not in that shape.
 * @example
 * fThaiDate('2026-12-25') // '25/12/2569'
 * fThaiDate('2026-12-25T13:05') // '25/12/2569 13:05'
 */
export function fThaiDate(value: string | null | undefined): string {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2})?)?$/.exec(value.trim());
  if (!match) return value;
  const [, year, month, day, hour, minute] = match;
  const date = `${day}/${month}/${Number(year) + 543}`;
  return hour ? `${date} ${hour}:${minute}` : date;
}
