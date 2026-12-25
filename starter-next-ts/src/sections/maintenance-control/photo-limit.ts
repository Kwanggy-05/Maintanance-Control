export const MAX_PHOTOS = 4;

export function addPhotosWithinLimit(
  current: File[],
  picked: Iterable<File>,
  max = MAX_PHOTOS
): { files: File[]; exceeded: boolean } {
  const incoming = Array.from(picked);
  const room = Math.max(0, max - current.length);
  const accepted = incoming.slice(0, room);
  return {
    files: [...current, ...accepted],
    exceeded: incoming.length > accepted.length,
  };
}
