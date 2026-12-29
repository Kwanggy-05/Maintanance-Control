// ----------------------------------------------------------------------

/** 1234.5 -> '1,234.50' */
export function formatBaht(value: number): string {
  return value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 1234.5 -> '฿1,234.50' */
export function formatBahtWithSign(value: number): string {
  return `฿${formatBaht(value)}`;
}

/** The time in Bangkok now, in the shape a datetime input takes ('YYYY-MM-DDTHH:mm'). */
export function bangkokDateTimeNow(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}
