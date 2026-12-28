// Keeps what someone typed into a ticket but has not saved yet, so leaving the page does not lose it.

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Values = Record<string, unknown>;

const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** One draft per account and ticket: people sharing a computer never see each other's. */
export const ticketDraftKey = (userId: number, ticketId: string) =>
  `mc-ticket-draft:${userId}:${ticketId}`;

const isGroup = (value: unknown): value is Values =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Only the values the user changed and has not saved: different from what the ticket held when it
 * was opened, and from what it holds now. Everything else keeps following the ticket.
 */
export function unsavedValues(current: object, opened: object, saved: object): Values {
  const result: Values = {};
  for (const [key, value] of Object.entries(current)) {
    const before = (opened as Values)[key];
    const now = (saved as Values)[key];
    if (isGroup(value) && isGroup(before) && isGroup(now)) {
      const group = unsavedValues(value, before, now);
      if (Object.keys(group).length > 0) result[key] = group;
    } else if (!isSame(value, before) && !isSame(value, now)) {
      result[key] = value;
    }
  }
  return result;
}

/** Puts a draft on top of the ticket's own values, ignoring anything of the wrong shape. */
export function applyDraft<T extends object>(base: T, draft: Values): T {
  const result = { ...base } as Values;
  for (const [key, value] of Object.entries(base)) {
    const drafted = draft[key];
    if (isGroup(value)) {
      if (isGroup(drafted)) result[key] = applyDraft(value, drafted);
    } else if (typeof drafted === typeof value && Array.isArray(drafted) === Array.isArray(value)) {
      result[key] = drafted;
    }
  }
  return result as T;
}

export function readDraft(storage: DraftStorage, key: string, now = Date.now()): Values {
  try {
    const stored = JSON.parse(storage.getItem(key) ?? 'null');
    if (!isGroup(stored) || !isGroup(stored.values)) return {};
    if (now - Number(stored.savedAt) > DRAFT_MAX_AGE_MS) {
      storage.removeItem(key);
      return {};
    }
    return stored.values;
  } catch {
    return {};
  }
}

export function writeDraft(storage: DraftStorage, key: string, values: Values, now = Date.now()) {
  try {
    if (Object.keys(values).length === 0) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify({ savedAt: now, values }));
  } catch {
    // Storage is full or blocked: the form still works, it just is not remembered.
  }
}
