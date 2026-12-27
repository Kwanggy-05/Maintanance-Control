export function parseDraftPartQty(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const qty = Number(trimmed);
  return Number.isSafeInteger(qty) && qty > 0 ? qty : null;
}

export function clampDraftPartQtyOnBlur(value: string, stockQty: number): string {
  const qty = parseDraftPartQty(value);
  if (qty === null) return '1';
  return String(Math.max(1, Math.min(Math.max(1, stockQty), qty)));
}
