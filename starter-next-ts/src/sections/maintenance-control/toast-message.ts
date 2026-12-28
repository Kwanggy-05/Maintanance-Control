export type McToastTone = 'success' | 'warning' | 'error';

/** A plain string is a success message; use the helpers below for the other tones. */
export type McToastMessage = string | { tone: McToastTone; text: string };

/** The user has to fix or check something before going on. */
export function toastWarning(text: string): McToastMessage {
  return { tone: 'warning', text };
}

/** The action was attempted and failed. */
export function toastError(text: string): McToastMessage {
  return { tone: 'error', text };
}
