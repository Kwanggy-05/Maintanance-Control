type SearchablePart = { code: string; name: string; barcode: string };

/** The part whose barcode or code is exactly this, as a scanner gives it. */
export function findPartByCode<T extends SearchablePart>(parts: T[], code: string): T | undefined {
  const wanted = code.trim().toLowerCase();
  if (!wanted) return undefined;
  return parts.find(
    (part) => part.barcode.toLowerCase() === wanted || part.code.toLowerCase() === wanted
  );
}

/** Parts whose name, code or barcode contains the text. No text keeps every part. */
export function searchParts<T extends SearchablePart>(parts: T[], query: string): T[] {
  const wanted = query.trim().toLowerCase();
  return parts.filter((part) =>
    [part.name, part.code, part.barcode].some((value) => value.toLowerCase().includes(wanted))
  );
}
