const STORAGE_KEY = 'mc-toast-after-reload';

/** Reloads the page and shows `message` again afterwards, so it is not cut short by the reload. */
export function reloadWithToast(message: string) {
  try {
    sessionStorage.setItem(STORAGE_KEY, message);
  } catch {
    // Storage may be blocked; the reload still has to happen.
  }
  window.location.reload();
}

/** Returns the message left by `reloadWithToast`, once. */
export function takeToastAfterReload(): string | null {
  try {
    const message = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    return message;
  } catch {
    return null;
  }
}
